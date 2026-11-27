import type { IslandCalibrationConfig } from './islandState';

export interface AndroidProjectFile {
  id: string;
  name: string;
  path: string;
  folder: string;
  language: 'kotlin' | 'xml' | 'gradle';
  summary: string;
  keyApis: string[];
  content: string;
}

export function generateKotlinProjectFiles(
  config: IslandCalibrationConfig
): AndroidProjectFile[] {
  const androidManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <!-- Draw Dynamic Island pill over the Xiaomi 11i centered punch-hole -->
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />

    <!-- Keep overlay alive reliably under MIUI 14 / HyperOS memory management -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />

    <!-- Required on Android 13+ (MIUI 14 / HyperOS) to display FGS notification -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <!-- Optional: prompt user to exempt app from Xiaomi Powerkeeper throttling -->
    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />

    <!-- Package visibility for Xiaomi MIUI / HyperOS Security Center intents -->
    <queries>
        <package android:name="com.miui.securitycenter" />
        <package android:name="com.miui.powerkeeper" />
    </queries>

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="CutoutIsland"
        android:supportsRtl="true"
        android:theme="@style/Theme.CutoutIsland">

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Foreground service hosting the WindowManager TYPE_APPLICATION_OVERLAY pill -->
        <service
            android:name=".service.IslandOverlayService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Persistent camera cutout overlay displaying active media controls and incoming notifications" />
        </service>

        <!-- System-bound listener for active MediaSessions and incoming notifications -->
        <service
            android:name=".service.IslandNotificationListener"
            android:exported="true"
            android:label="CutoutIsland Media &amp; Alerts"
            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">
            <intent-filter>
                <action android:name="android.service.notification.NotificationListenerService" />
            </intent-filter>
        </service>

    </application>
</manifest>
`;

  const islandOverlayService = `package com.island.xiaomi11i.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.dynamicanimation.animation.FloatValueHolder
import androidx.dynamicanimation.animation.SpringAnimation
import androidx.dynamicanimation.animation.SpringForce
import com.island.xiaomi11i.MainActivity
import com.island.xiaomi11i.data.IslandConfig
import com.island.xiaomi11i.data.IslandContent
import com.island.xiaomi11i.data.IslandStateBus
import com.island.xiaomi11i.ui.IslandPillView
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

/**
 * Lightweight ForegroundService drawing a hardware-accelerated black pill
 * centered over the Xiaomi 11i top punch-hole cutout using TYPE_APPLICATION_OVERLAY.
 */
class IslandOverlayService : Service() {

    private lateinit var windowManager: WindowManager
    private lateinit var layoutParams: WindowManager.LayoutParams
    private lateinit var pillView: IslandPillView

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var autoCollapseJob: Job? = null
    private var isExpanded = false
    private var currentContent: IslandContent = IslandContent.Idle

    private var widthSpring: SpringAnimation? = null
    private var heightSpring: SpringAnimation? = null
    private var radiusSpring: SpringAnimation? = null

    private var currentWidthPx = 0f
    private var currentHeightPx = 0f
    private var currentRadiusPx = 0f

    override fun onCreate() {
        super.onCreate()
        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return
        }

        startForegroundCompat()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        attachOverlayPill()
        observeIslandState()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startForegroundCompat() {
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Dynamic Island Overlay",
                NotificationManager.IMPORTANCE_MIN
            ).apply {
                description = "Keeps the camera cutout pill active in the status bar"
                setShowBadge(false)
            }
            manager.createNotificationChannel(channel)
        }

        val openAppIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle("CutoutIsland active")
            .setContentText("Centered over Xiaomi 11i camera cutout")
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setContentIntent(openAppIntent)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun attachOverlayPill() {
        val initWidth = IslandConfig.IDLE_WIDTH_DP.dpToPx()
        val initHeight = IslandConfig.COLLAPSED_HEIGHT_DP.dpToPx()
        currentWidthPx = initWidth.toFloat()
        currentHeightPx = initHeight.toFloat()
        currentRadiusPx = initHeight / 2f

        layoutParams = WindowManager.LayoutParams(
            initWidth,
            initHeight,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
                WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            // Xiaomi 11i centered punch-hole vertical alignment (${config.cutoutOffsetYDp}dp)
            y = IslandConfig.CUTOUT_OFFSET_Y_DP.dpToPx()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        pillView = IslandPillView(
            context = this,
            onMediaAction = { action -> IslandStateBus.dispatchMediaAction(action) },
            onDismissNotification = {
                IslandStateBus.clearNotification()
                collapsePill()
            }
        ).apply {
            setCornerRadiusPx(currentRadiusPx)
            setOnClickListener {
                if (currentContent !is IslandContent.Idle) {
                    if (isExpanded) collapsePill() else expandPill()
                }
            }
            // FLAG_WATCH_OUTSIDE_TOUCH delivers MotionEvent.ACTION_OUTSIDE when user taps screen
            setOnTouchListener { _, event ->
                if (event.action == MotionEvent.ACTION_OUTSIDE && isExpanded) {
                    collapsePill()
                    true
                } else {
                    false
                }
            }
        }

        windowManager.addView(pillView, layoutParams)
    }

    private fun observeIslandState() {
        serviceScope.launch {
            IslandStateBus.content.collectLatest { content ->
                currentContent = content
                autoCollapseJob?.cancel()

                when (content) {
                    is IslandContent.Idle -> {
                        isExpanded = false
                        pillView.bind(content, expanded = false)
                        animatePillTo(
                            targetWidthPx = IslandConfig.IDLE_WIDTH_DP.dpToPx().toFloat(),
                            targetHeightPx = IslandConfig.COLLAPSED_HEIGHT_DP.dpToPx().toFloat(),
                            targetRadiusPx = IslandConfig.COLLAPSED_HEIGHT_DP.dpToPx() / 2f
                        )
                    }

                    is IslandContent.Media -> {
                        pillView.bind(content, expanded = isExpanded)
                        if (isExpanded) {
                            animateToExpanded()
                        } else {
                            animateToCompact()
                        }
                    }

                    is IslandContent.NotificationAlert -> {
                        isExpanded = false
                        pillView.bind(content, expanded = false)
                        animateToCompact()
                        scheduleNotificationAutoCollapse()
                    }
                }
            }
        }
    }

    private fun expandPill() {
        isExpanded = true
        autoCollapseJob?.cancel()
        pillView.bind(currentContent, expanded = true)
        animateToExpanded()
    }

    private fun collapsePill() {
        isExpanded = false
        pillView.bind(currentContent, expanded = false)
        if (currentContent is IslandContent.Idle) {
            animatePillTo(
                targetWidthPx = IslandConfig.IDLE_WIDTH_DP.dpToPx().toFloat(),
                targetHeightPx = IslandConfig.COLLAPSED_HEIGHT_DP.dpToPx().toFloat(),
                targetRadiusPx = IslandConfig.COLLAPSED_HEIGHT_DP.dpToPx() / 2f
            )
        } else {
            animateToCompact()
        }
    }

    private fun animateToCompact() {
        val h = IslandConfig.COLLAPSED_HEIGHT_DP.dpToPx().toFloat()
        animatePillTo(
            targetWidthPx = IslandConfig.COMPACT_WIDTH_DP.dpToPx().toFloat(),
            targetHeightPx = h,
            targetRadiusPx = h / 2f
        )
    }

    private fun animateToExpanded() {
        animatePillTo(
            targetWidthPx = IslandConfig.EXPANDED_WIDTH_DP.dpToPx().toFloat(),
            targetHeightPx = IslandConfig.EXPANDED_HEIGHT_DP.dpToPx().toFloat(),
            targetRadiusPx = IslandConfig.EXPANDED_CORNER_RADIUS_DP.dpToPx().toFloat()
        )
    }

    private fun animatePillTo(
        targetWidthPx: Float,
        targetHeightPx: Float,
        targetRadiusPx: Float
    ) {
        widthSpring?.cancel()
        heightSpring?.cancel()
        radiusSpring?.cancel()

        val stiffness = IslandConfig.SPRING_STIFFNESS
        val damping = IslandConfig.SPRING_DAMPING_RATIO

        widthSpring = SpringAnimation(FloatValueHolder(currentWidthPx)).apply {
            spring = SpringForce(targetWidthPx).setStiffness(stiffness).setDampingRatio(damping)
            addUpdateListener { _, value, _ ->
                currentWidthPx = value
                updateWindowSize()
            }
            start()
        }

        heightSpring = SpringAnimation(FloatValueHolder(currentHeightPx)).apply {
            spring = SpringForce(targetHeightPx).setStiffness(stiffness).setDampingRatio(damping)
            addUpdateListener { _, value, _ ->
                currentHeightPx = value
                updateWindowSize()
            }
            start()
        }

        radiusSpring = SpringAnimation(FloatValueHolder(currentRadiusPx)).apply {
            spring = SpringForce(targetRadiusPx).setStiffness(stiffness).setDampingRatio(damping)
            addUpdateListener { _, value, _ ->
                currentRadiusPx = value
                pillView.setCornerRadiusPx(value)
            }
            start()
        }
    }

    private fun updateWindowSize() {
        if (!::pillView.isInitialized || !pillView.isAttachedToWindow) return
        layoutParams.width = currentWidthPx.roundToInt().coerceAtLeast(1)
        layoutParams.height = currentHeightPx.roundToInt().coerceAtLeast(1)
        windowManager.updateViewLayout(pillView, layoutParams)
    }

    private fun scheduleNotificationAutoCollapse() {
        autoCollapseJob = serviceScope.launch {
            delay(IslandConfig.NOTIFICATION_AUTO_COLLAPSE_MS)
            if (!isExpanded && currentContent is IslandContent.NotificationAlert) {
                IslandStateBus.clearNotification()
            }
        }
    }

    private fun Int.dpToPx(): Int =
        (this * resources.displayMetrics.density).roundToInt()

    override fun onDestroy() {
        widthSpring?.cancel()
        heightSpring?.cancel()
        radiusSpring?.cancel()
        serviceScope.cancel()
        if (::pillView.isInitialized && pillView.isAttachedToWindow) {
            windowManager.removeViewImmediate(pillView)
        }
        super.onDestroy()
    }

    companion object {
        const val CHANNEL_ID = "cutout_island_overlay"
        const val NOTIFICATION_ID = 1101
        const val ACTION_STOP = "com.island.xiaomi11i.action.STOP_OVERLAY"

        fun start(context: Context) {
            val intent = Intent(context, IslandOverlayService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, IslandOverlayService::class.java))
        }
    }
}
`;

  const islandNotificationListener = `package com.island.xiaomi11i.service

import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.island.xiaomi11i.data.IslandContent
import com.island.xiaomi11i.data.IslandStateBus
import com.island.xiaomi11i.data.MediaAction

/**
 * Monitors active MediaSessions (Spotify, YouTube Music, etc.) and incoming
 * user notifications, forwarding lightweight snapshots to IslandStateBus.
 */
class IslandNotificationListener : NotificationListenerService() {

    private lateinit var mediaSessionManager: MediaSessionManager
    private var activeController: MediaController? = null

    private val sessionsChangedListener =
        MediaSessionManager.OnActiveSessionsChangedListener { controllers ->
            bindPrimaryController(controllers)
        }

    private val controllerCallback = object : MediaController.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackState?) {
            publishCurrentMedia()
        }

        override fun onMetadataChanged(metadata: MediaMetadata?) {
            publishCurrentMedia()
        }

        override fun onSessionDestroyed() {
            activeController = null
            IslandStateBus.updateMedia(null)
        }
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        mediaSessionManager =
            getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager

        val component = ComponentName(this, IslandNotificationListener::class.java)
        try {
            val controllers = mediaSessionManager.getActiveSessions(component)
            bindPrimaryController(controllers)
            mediaSessionManager.addOnActiveSessionsChangedListener(
                sessionsChangedListener,
                component
            )
        } catch (_: SecurityException) {
            // Notification access revoked by user or MIUI Security Center
        }

        // Wire expanded pill transport buttons back into the live MediaController
        IslandStateBus.registerMediaActionHandler { action ->
            val controls = activeController?.transportControls ?: return@registerMediaActionHandler
            when (action) {
                MediaAction.TOGGLE_PLAY_PAUSE -> {
                    val state = activeController?.playbackState?.state
                    if (state == PlaybackState.STATE_PLAYING) controls.pause() else controls.play()
                }
                MediaAction.NEXT -> controls.skipToNext()
                MediaAction.PREVIOUS -> controls.skipToPrevious()
            }
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        // Ignore our own foreground service notification & silent ongoing system banners
        if (sbn.packageName == packageName) return
        if (sbn.isOngoing) return

        val extras = sbn.notification.extras
        // MediaStyle notifications are already handled with higher fidelity via MediaSessionManager
        if (extras.containsKey("android.mediaSession")) return

        val title = extras.getCharSequence("android.title")?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence("android.text")?.toString()?.trim().orEmpty()
        if (title.isEmpty() && text.isEmpty()) return

        val appLabel = runCatching {
            val appInfo = packageManager.getApplicationInfo(sbn.packageName, 0)
            packageManager.getApplicationLabel(appInfo).toString()
        }.getOrDefault(sbn.packageName)

        IslandStateBus.postNotification(
            IslandContent.NotificationAlert(
                key = sbn.key,
                packageName = sbn.packageName,
                appName = appLabel,
                sender = title.ifEmpty { appLabel },
                body = text
            )
        )
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        val current = IslandStateBus.content.value
        if (current is IslandContent.NotificationAlert && current.key == sbn.key) {
            IslandStateBus.clearNotification()
        }
    }

    private fun bindPrimaryController(controllers: List<MediaController>?) {
        activeController?.unregisterCallback(controllerCallback)

        // Prefer the actively playing session; fall back to the first session with metadata
        val candidate = controllers.orEmpty().firstOrNull {
            it.playbackState?.state == PlaybackState.STATE_PLAYING
        } ?: controllers.orEmpty().firstOrNull {
            it.metadata != null
        }

        activeController = candidate
        candidate?.registerCallback(controllerCallback)
        publishCurrentMedia()
    }

    private fun publishCurrentMedia() {
        val controller = activeController
        val metadata = controller?.metadata
        if (controller == null || metadata == null) {
            IslandStateBus.updateMedia(null)
            return
        }

        val title = metadata.getString(MediaMetadata.METADATA_KEY_TITLE) ?: "Unknown Title"
        val artist = metadata.getString(MediaMetadata.METADATA_KEY_ARTIST)
            ?: metadata.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST)
            ?: controller.packageName
        val art = metadata.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART)
            ?: metadata.getBitmap(MediaMetadata.METADATA_KEY_ART)
        val isPlaying = controller.playbackState?.state == PlaybackState.STATE_PLAYING

        IslandStateBus.updateMedia(
            IslandContent.Media(
                title = title,
                artist = artist,
                packageName = controller.packageName,
                isPlaying = isPlaying,
                albumArt = art
            )
        )
    }

    override fun onListenerDisconnected() {
        activeController?.unregisterCallback(controllerCallback)
        activeController = null
        IslandStateBus.registerMediaActionHandler(null)
        if (::mediaSessionManager.isInitialized) {
            mediaSessionManager.removeOnActiveSessionsChangedListener(sessionsChangedListener)
        }
        super.onListenerDisconnected()
    }
}
`;

  const islandPillView = `package com.island.xiaomi11i.ui

import android.content.Context
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.ViewOutlineProvider
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import com.island.xiaomi11i.data.IslandContent
import com.island.xiaomi11i.data.MediaAction
import kotlin.math.roundToInt

/**
 * Pure programmatic Android View for minimal RAM usage inside IslandOverlayService.
 * Renders an obsidian AMOLED black pill (#000000) that seamlessly hides the
 * Xiaomi 11i's centered punch-hole camera lens.
 */
class IslandPillView(
    context: Context,
    private val onMediaAction: (MediaAction) -> Unit,
    private val onDismissNotification: () -> Unit
) : FrameLayout(context) {

    private var cornerRadiusPx: Float = 17.dp().toFloat()

    private val backgroundDrawable = GradientDrawable().apply {
        setColor(Color.BLACK)
        cornerRadius = cornerRadiusPx
    }

    // Compact row leaves center 28dp clear for the Xiaomi 11i front camera lens
    private val compactRow = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(10.dp(), 0, 10.dp(), 0)
    }

    private val compactArt = ImageView(context).apply {
        scaleType = ImageView.ScaleType.CENTER_CROP
        clipToOutline = true
        outlineProvider = circularOutline()
    }

    private val compactRightLabel = TextView(context).apply {
        setTextColor(Color.parseColor("#E2E8F0"))
        textSize = 11f
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
        gravity = Gravity.END
    }

    // Expanded container swaps between rich Media Card and Notification Card
    private val expandedContainer = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(18.dp(), 16.dp(), 18.dp(), 16.dp())
        visibility = View.GONE
    }

    private val expandedTitle = TextView(context).apply {
        setTextColor(Color.WHITE)
        textSize = 15f
        typeface = Typeface.DEFAULT_BOLD
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
    }

    private val expandedSubtitle = TextView(context).apply {
        setTextColor(Color.parseColor("#94A3B8"))
        textSize = 13f
        maxLines = 2
        ellipsize = TextUtils.TruncateAt.END
    }

    private val expandedArt = ImageView(context).apply {
        scaleType = ImageView.ScaleType.CENTER_CROP
        clipToOutline = true
        outlineProvider = roundedOutline(12.dp().toFloat())
    }

    private val controlsRow = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER
    }

    private val prevBtn = mediaButton(android.R.drawable.ic_media_previous, "Previous") {
        onMediaAction(MediaAction.PREVIOUS)
    }
    private val playPauseBtn = mediaButton(android.R.drawable.ic_media_pause, "Play or pause") {
        onMediaAction(MediaAction.TOGGLE_PLAY_PAUSE)
    }
    private val nextBtn = mediaButton(android.R.drawable.ic_media_next, "Next") {
        onMediaAction(MediaAction.NEXT)
    }
    private val dismissBtn = TextView(context).apply {
        text = "Dismiss"
        setTextColor(Color.parseColor("#F8FAFC"))
        textSize = 12f
        typeface = Typeface.DEFAULT_BOLD
        setPadding(14.dp(), 6.dp(), 14.dp(), 6.dp())
        background = GradientDrawable().apply {
            setColor(Color.parseColor("#1E293B"))
            cornerRadius = 16.dp().toFloat()
        }
        setOnClickListener { onDismissNotification() }
    }

    init {
        background = backgroundDrawable
        clipToOutline = true
        elevation = 12.dp().toFloat()
        outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(view: View, outline: Outline) {
                outline.setRoundRect(0, 0, view.width, view.height, cornerRadiusPx)
            }
        }

        // Build compact row: [Left Art] --- [Camera Cutout Gap] --- [Right Status]
        compactRow.addView(compactArt, LinearLayout.LayoutParams(20.dp(), 20.dp()))
        compactRow.addView(
            View(context),
            LinearLayout.LayoutParams(0, 1, 1f)
        )
        compactRow.addView(
            compactRightLabel,
            LinearLayout.LayoutParams(56.dp(), LayoutParams.WRAP_CONTENT)
        )
        addView(compactRow, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))

        // Build expanded card layout
        val headerRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        headerRow.addView(
            expandedArt,
            LinearLayout.LayoutParams(48.dp(), 48.dp()).apply { marginEnd = 14.dp() }
        )
        val textCol = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
        textCol.addView(expandedTitle)
        textCol.addView(expandedSubtitle)
        headerRow.addView(textCol, LinearLayout.LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))

        expandedContainer.addView(headerRow)

        controlsRow.addView(prevBtn, LinearLayout.LayoutParams(44.dp(), 44.dp()))
        controlsRow.addView(
            playPauseBtn,
            LinearLayout.LayoutParams(52.dp(), 44.dp()).apply {
                marginStart = 12.dp()
                marginEnd = 12.dp()
            }
        )
        controlsRow.addView(nextBtn, LinearLayout.LayoutParams(44.dp(), 44.dp()))
        controlsRow.addView(dismissBtn)

        expandedContainer.addView(
            controlsRow,
            LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT).apply {
                topMargin = 14.dp()
            }
        )
        addView(
            expandedContainer,
            LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
        )
    }

    fun setCornerRadiusPx(radiusPx: Float) {
        cornerRadiusPx = radiusPx
        backgroundDrawable.cornerRadius = radiusPx
        invalidateOutline()
    }

    fun bind(content: IslandContent, expanded: Boolean) {
        when (content) {
            is IslandContent.Idle -> {
                compactRow.visibility = View.GONE
                expandedContainer.visibility = View.GONE
            }

            is IslandContent.Media -> {
                compactRow.visibility = if (expanded) View.GONE else View.VISIBLE
                expandedContainer.visibility = if (expanded) View.VISIBLE else View.GONE

                if (content.albumArt != null) {
                    compactArt.setImageBitmap(content.albumArt)
                    expandedArt.setImageBitmap(content.albumArt)
                } else {
                    compactArt.setImageResource(android.R.drawable.ic_media_play)
                    expandedArt.setImageResource(android.R.drawable.ic_media_play)
                }
                compactRightLabel.text = if (content.isPlaying) "Playing" else "Paused"
                expandedTitle.text = content.title
                expandedSubtitle.text = content.artist
                playPauseBtn.setImageResource(
                    if (content.isPlaying) android.R.drawable.ic_media_pause
                    else android.R.drawable.ic_media_play
                )

                prevBtn.visibility = View.VISIBLE
                playPauseBtn.visibility = View.VISIBLE
                nextBtn.visibility = View.VISIBLE
                dismissBtn.visibility = View.GONE
            }

            is IslandContent.NotificationAlert -> {
                compactRow.visibility = if (expanded) View.GONE else View.VISIBLE
                expandedContainer.visibility = if (expanded) View.VISIBLE else View.GONE

                compactArt.setImageResource(android.R.drawable.ic_dialog_email)
                expandedArt.setImageResource(android.R.drawable.ic_dialog_email)
                compactRightLabel.text = content.appName
                expandedTitle.text = content.sender
                expandedSubtitle.text = content.body

                prevBtn.visibility = View.GONE
                playPauseBtn.visibility = View.GONE
                nextBtn.visibility = View.GONE
                dismissBtn.visibility = View.VISIBLE
            }
        }
    }

    private fun mediaButton(iconRes: Int, description: String, onClick: () -> Unit) =
        ImageButton(context).apply {
            setImageResource(iconRes)
            contentDescription = description
            setColorFilter(Color.WHITE)
            setBackgroundColor(Color.TRANSPARENT)
            setOnClickListener { onClick() }
        }

    private fun circularOutline() = object : ViewOutlineProvider() {
        override fun getOutline(view: View, outline: Outline) {
            outline.setOval(0, 0, view.width, view.height)
        }
    }

    private fun roundedOutline(radius: Float) = object : ViewOutlineProvider() {
        override fun getOutline(view: View, outline: Outline) {
            outline.setRoundRect(0, 0, view.width, view.height, radius)
        }
    }

    private fun Int.dp(): Int = (this * resources.displayMetrics.density).roundToInt()
}
`;

  const islandStateBus = `package com.island.xiaomi11i.data

import android.graphics.Bitmap
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

enum class MediaAction {
    TOGGLE_PLAY_PAUSE,
    NEXT,
    PREVIOUS
}

sealed interface IslandContent {
    data object Idle : IslandContent

    data class Media(
        val title: String,
        val artist: String,
        val packageName: String,
        val isPlaying: Boolean,
        val albumArt: Bitmap? = null
    ) : IslandContent

    data class NotificationAlert(
        val key: String,
        val packageName: String,
        val appName: String,
        val sender: String,
        val body: String
    ) : IslandContent
}

/**
 * In-process reactive state bus connecting IslandNotificationListener
 * to IslandOverlayService without Binder IPC overhead.
 */
object IslandStateBus {
    private var latestMedia: IslandContent.Media? = null
    private var activeNotification: IslandContent.NotificationAlert? = null
    private var mediaActionHandler: ((MediaAction) -> Unit)? = null

    private val _content = MutableStateFlow<IslandContent>(IslandContent.Idle)
    val content: StateFlow<IslandContent> = _content.asStateFlow()

    fun updateMedia(media: IslandContent.Media?) {
        latestMedia = media
        recompute()
    }

    fun postNotification(alert: IslandContent.NotificationAlert) {
        activeNotification = alert
        recompute()
    }

    fun clearNotification() {
        activeNotification = null
        recompute()
    }

    fun registerMediaActionHandler(handler: ((MediaAction) -> Unit)?) {
        mediaActionHandler = handler
    }

    fun dispatchMediaAction(action: MediaAction) {
        mediaActionHandler?.invoke(action)
    }

    private fun recompute() {
        // Incoming notification takes temporary priority over background media
        _content.value = activeNotification ?: latestMedia ?: IslandContent.Idle
    }
}
`;

  const miuiPermissionHelper = `package com.island.xiaomi11i.util

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat

/**
 * Clean Xiaomi MIUI 14 / HyperOS permission checker and deep-link launcher.
 * Handles both standard AOSP dialogs and Xiaomi Security Center workarounds.
 */
object MiuiPermissionHelper {

    fun isXiaomiDevice(): Boolean {
        val brand = Build.MANUFACTURER.lowercase()
        return brand.contains("xiaomi") || brand.contains("redmi") || brand.contains("poco")
    }

    fun hasOverlayPermission(context: Context): Boolean {
        return Settings.canDrawOverlays(context)
    }

    fun hasNotificationAccess(context: Context): Boolean {
        return NotificationManagerCompat
            .getEnabledListenerPackages(context)
            .contains(context.packageName)
    }

    fun isIgnoringBatteryOptimizations(context: Context): Boolean {
        val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        return pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    /**
     * Opens SYSTEM_ALERT_WINDOW permission. On MIUI/HyperOS, falls back cleanly
     * between AOSP Manage Overlay and Xiaomi's APP_PERM_EDITOR screen.
     */
    fun openOverlayPermissionSettings(context: Context) {
        val aospIntent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:\${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

        if (!tryStart(context, aospIntent)) {
            openMiuiAppPermissions(context)
        }
    }

    /**
     * Opens Notification Access list so user can enable IslandNotificationListener.
     * Note: On HyperOS / Android 13+, sideloaded APKs require enabling
     * "Allow restricted settings" in App Info first.
     */
    fun openNotificationAccessSettings(context: Context) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        tryStart(context, intent)
    }

    /**
     * Opens Xiaomi's Other Permissions editor for "Display pop-up windows while
     * running in the background" and "Show on Lock screen".
     */
    fun openMiuiAppPermissions(context: Context) {
        val miuiIntent = Intent("miui.intent.action.APP_PERM_EDITOR").apply {
            setClassName(
                "com.miui.securitycenter",
                "com.miui.permcenter.permissions.PermissionsEditorActivity"
            )
            putExtra("extra_pkgname", context.packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (!tryStart(context, miuiIntent)) {
            openAppDetailsSettings(context)
        }
    }

    /**
     * Opens MIUI / HyperOS Autostart manager so IslandOverlayService survives
     * task-switcher swipe-away and device reboots.
     */
    fun openMiuiAutostartSettings(context: Context) {
        val autostartIntent = Intent().apply {
            component = ComponentName(
                "com.miui.securitycenter",
                "com.miui.permcenter.autostart.AutoStartManagementActivity"
            )
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (!tryStart(context, autostartIntent)) {
            openAppDetailsSettings(context)
        }
    }

    /**
     * Requests "No restrictions" battery policy to prevent MIUI Powerkeeper
     * from freezing the NotificationListenerService binder.
     */
    fun requestIgnoreBatteryOptimization(context: Context) {
        val intent = Intent(
            Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
            Uri.parse("package:\${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (!tryStart(context, intent)) {
            openAppDetailsSettings(context)
        }
    }

    /**
     * Opens Android App Info page (needed on Android 13+/HyperOS to tap
     * the 3-dot menu -> "Allow restricted settings" for sideloaded APKs).
     */
    fun openAppDetailsSettings(context: Context) {
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:\${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        tryStart(context, intent)
    }

    private fun tryStart(context: Context, intent: Intent): Boolean {
        return runCatching {
            context.startActivity(intent)
            true
        }.getOrDefault(false)
    }
}
`;

  const mainActivity = `package com.island.xiaomi11i

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.island.xiaomi11i.service.IslandOverlayService
import com.island.xiaomi11i.util.MiuiPermissionHelper

class MainActivity : AppCompatActivity() {

    private lateinit var overlayStatusText: TextView
    private lateinit var listenerStatusText: TextView
    private lateinit var batteryStatusText: TextView
    private lateinit var toggleServiceBtn: Button

    private val notificationPermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { refreshPermissionUi() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        overlayStatusText = findViewById(R.id.tvOverlayStatus)
        listenerStatusText = findViewById(R.id.tvListenerStatus)
        batteryStatusText = findViewById(R.id.tvBatteryStatus)
        toggleServiceBtn = findViewById(R.id.btnToggleOverlay)

        findViewById<Button>(R.id.btnGrantOverlay).setOnClickListener {
            MiuiPermissionHelper.openOverlayPermissionSettings(this)
        }
        findViewById<Button>(R.id.btnGrantListener).setOnClickListener {
            MiuiPermissionHelper.openNotificationAccessSettings(this)
        }
        findViewById<Button>(R.id.btnMiuiAutostart).setOnClickListener {
            MiuiPermissionHelper.openMiuiAutostartSettings(this)
        }
        findViewById<Button>(R.id.btnMiuiOtherPerms).setOnClickListener {
            MiuiPermissionHelper.openMiuiAppPermissions(this)
        }
        findViewById<Button>(R.id.btnBatteryOpt).setOnClickListener {
            MiuiPermissionHelper.requestIgnoreBatteryOptimization(this)
        }

        toggleServiceBtn.setOnClickListener {
            if (!MiuiPermissionHelper.hasOverlayPermission(this)) {
                MiuiPermissionHelper.openOverlayPermissionSettings(this)
                return@setOnClickListener
            }
            ensurePostNotificationsPermission()
            IslandOverlayService.start(this)
        }
    }

    override fun onResume() {
        super.onResume()
        refreshPermissionUi()
    }

    private fun ensurePostNotificationsPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun refreshPermissionUi() {
        val overlayOk = MiuiPermissionHelper.hasOverlayPermission(this)
        val listenerOk = MiuiPermissionHelper.hasNotificationAccess(this)
        val batteryOk = MiuiPermissionHelper.isIgnoringBatteryOptimizations(this)

        overlayStatusText.text =
            if (overlayOk) "Overlay Permission: Granted" else "Overlay Permission: Required"
        listenerStatusText.text =
            if (listenerOk) "Notification Access: Granted" else "Notification Access: Required"
        batteryStatusText.text =
            if (batteryOk) "Battery Policy: Unrestricted" else "Battery Policy: MIUI Optimized"

        toggleServiceBtn.isEnabled = overlayOk && listenerOk
    }
}
`;

  const islandConfig = `package com.island.xiaomi11i.data

/**
 * Hardware-calibrated dimensions & spring physics for Xiaomi 11i 5G (pissarro).
 * Display: 6.67" AMOLED 1080x2400 (~395 dpi) with centered top punch-hole cutout.
 *
 * Values stay synced with CutoutIsland Studio calibration sliders.
 */
object IslandConfig {
    /** Distance from physical screen top edge to top of the black pill (dp) */
    const val CUTOUT_OFFSET_Y_DP = ${config.cutoutOffsetYDp}

    /** Resting idle pill width enveloping the centered front camera lens (dp) */
    const val IDLE_WIDTH_DP = ${config.idleWidthDp}

    /** Compact pill width displaying artwork + status around camera cutout (dp) */
    const val COMPACT_WIDTH_DP = ${config.compactWidthDp}

    /** Collapsed pill height in status bar cutout region (dp) */
    const val COLLAPSED_HEIGHT_DP = ${config.collapsedHeightDp}

    /** Expanded interactive Media / Notification card width (dp) */
    const val EXPANDED_WIDTH_DP = ${config.expandedWidthDp}

    /** Expanded interactive card height (dp) */
    const val EXPANDED_HEIGHT_DP = ${config.expandedHeightDp}

    /** Corner radius when expanded (dp) */
    const val EXPANDED_CORNER_RADIUS_DP = ${config.expandedCornerRadiusDp}

    /** androidx.dynamicanimation SpringForce stiffness */
    const val SPRING_STIFFNESS = ${config.springStiffness.toFixed(1)}f

    /** androidx.dynamicanimation SpringForce damping ratio */
    const val SPRING_DAMPING_RATIO = ${config.springDampingRatio.toFixed(2)}f

    /** Delay before non-expanded incoming notifications collapse back (ms) */
    const val NOTIFICATION_AUTO_COLLAPSE_MS = ${config.notificationAutoCollapseMs}L
}
`;

  const appBuildGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.island.xiaomi11i"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.island.xiaomi11i"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")

    // SpringAnimation for fluid Dynamic Island pill morphing
    implementation("androidx.dynamicanimation:dynamicanimation-ktx:1.0.0-alpha03")

    // Coroutines for reactive StateFlow collection in IslandOverlayService
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
`;

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "Xiaomi11iCutoutIsland"
include(":app")
`;

  const activityMainXml = `<?xml version="1.0" encoding="utf-8"?>
<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#0F172A"
    android:padding="20dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="CutoutIsland for Xiaomi 11i"
            android:textColor="#FFFFFF"
            android:textSize="22sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/tvOverlayStatus"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:text="Overlay Permission: Checking..."
            android:textColor="#CBD5E1"
            android:textSize="14sp" />

        <Button
            android:id="@+id/btnGrantOverlay"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="1. Grant Display Over Other Apps" />

        <TextView
            android:id="@+id/tvListenerStatus"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:text="Notification Access: Checking..."
            android:textColor="#CBD5E1"
            android:textSize="14sp" />

        <Button
            android:id="@+id/btnGrantListener"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="2. Enable Notification Access" />

        <Button
            android:id="@+id/btnMiuiAutostart"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:text="3. Enable MIUI / HyperOS Autostart" />

        <Button
            android:id="@+id/btnMiuiOtherPerms"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="4. MIUI Background Pop-up Permission" />

        <TextView
            android:id="@+id/tvBatteryStatus"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:text="Battery Policy: Checking..."
            android:textColor="#CBD5E1"
            android:textSize="14sp" />

        <Button
            android:id="@+id/btnBatteryOpt"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="5. Set Battery Saver to No Restrictions" />

        <Button
            android:id="@+id/btnToggleOverlay"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="24dp"
            android:text="Start Dynamic Island Overlay" />

    </LinearLayout>
</ScrollView>
`;

  const themesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.CutoutIsland" parent="Theme.Material3.DayNight.NoActionBar">
        <item name="android:statusBarColor">#0F172A</item>
        <item name="android:navigationBarColor">#0F172A</item>
    </style>
</resources>
`;

  return [
    {
      id: 'manifest',
      name: 'AndroidManifest.xml',
      path: 'app/src/main/AndroidManifest.xml',
      folder: 'app/src/main',
      language: 'xml',
      summary:
        'Declares SYSTEM_ALERT_WINDOW, Android 14+ specialUse foreground service metadata, BIND_NOTIFICATION_LISTENER_SERVICE, and MIUI Security Center package queries.',
      keyApis: [
        'SYSTEM_ALERT_WINDOW',
        'FOREGROUND_SERVICE_SPECIAL_USE',
        'BIND_NOTIFICATION_LISTENER_SERVICE',
        'com.miui.securitycenter',
      ],
      content: androidManifest,
    },
    {
      id: 'overlay-service',
      name: 'IslandOverlayService.kt',
      path: 'app/src/main/java/com/island/xiaomi11i/service/IslandOverlayService.kt',
      folder: 'service',
      language: 'kotlin',
      summary:
        'Foreground service attaching a TYPE_APPLICATION_OVERLAY black pill over the Xiaomi 11i centered punch-hole with SpringAnimation morphing and ACTION_OUTSIDE collapse.',
      keyApis: [
        'TYPE_APPLICATION_OVERLAY',
        'LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES',
        'FLAG_WATCH_OUTSIDE_TOUCH',
        'SpringAnimation',
      ],
      content: islandOverlayService,
    },
    {
      id: 'notification-listener',
      name: 'IslandNotificationListener.kt',
      path: 'app/src/main/java/com/island/xiaomi11i/service/IslandNotificationListener.kt',
      folder: 'service',
      language: 'kotlin',
      summary:
        'System-bound NotificationListenerService that attaches to MediaSessionManager for live track metadata + transport controls and filters incoming notifications.',
      keyApis: [
        'NotificationListenerService',
        'MediaSessionManager',
        'MediaController.Callback',
        'transportControls',
      ],
      content: islandNotificationListener,
    },
    {
      id: 'pill-view',
      name: 'IslandPillView.kt',
      path: 'app/src/main/java/com/island/xiaomi11i/ui/IslandPillView.kt',
      folder: 'ui',
      language: 'kotlin',
      summary:
        'Lightweight programmatic FrameLayout with ViewOutlineProvider pill clipping, reserving the center zone for the physical Xiaomi 11i camera lens.',
      keyApis: [
        'ViewOutlineProvider',
        'GradientDrawable',
        'MediaAction',
        'AMOLED #000000',
      ],
      content: islandPillView,
    },
    {
      id: 'state-bus',
      name: 'IslandStateBus.kt',
      path: 'app/src/main/java/com/island/xiaomi11i/data/IslandStateBus.kt',
      folder: 'data',
      language: 'kotlin',
      summary:
        'Zero-IPC MutableStateFlow singleton coordinating active media sessions, temporary notification overrides, and transport button callbacks.',
      keyApis: ['MutableStateFlow', 'IslandContent', 'MediaAction'],
      content: islandStateBus,
    },
    {
      id: 'miui-helper',
      name: 'MiuiPermissionHelper.kt',
      path: 'app/src/main/java/com/island/xiaomi11i/util/MiuiPermissionHelper.kt',
      folder: 'util',
      language: 'kotlin',
      summary:
        'Handles AOSP overlay & notification access alongside Xiaomi MIUI 14 / HyperOS Autostart, Background Pop-up Windows, Restricted Settings, and Powerkeeper exemptions.',
      keyApis: [
        'Settings.canDrawOverlays',
        'APP_PERM_EDITOR',
        'AutoStartManagementActivity',
        'ACTION_NOTIFICATION_LISTENER_SETTINGS',
      ],
      content: miuiPermissionHelper,
    },
    {
      id: 'island-config',
      name: 'IslandConfig.kt',
      path: 'app/src/main/java/com/island/xiaomi11i/data/IslandConfig.kt',
      folder: 'data',
      language: 'kotlin',
      summary:
        'Live-calibrated Xiaomi 11i (pissarro) punch-hole geometry and SpringForce constants. Adjust sliders in Calibration to update this file automatically.',
      keyApis: [
        `CUTOUT_OFFSET_Y_DP = ${config.cutoutOffsetYDp}`,
        `COMPACT_WIDTH_DP = ${config.compactWidthDp}`,
        `SPRING_STIFFNESS = ${config.springStiffness}f`,
      ],
      content: islandConfig,
    },
    {
      id: 'main-activity',
      name: 'MainActivity.kt',
      path: 'app/src/main/java/com/island/xiaomi11i/MainActivity.kt',
      folder: 'app/src/main/java/com/island/xiaomi11i',
      language: 'kotlin',
      summary:
        'Permission onboarding dashboard checking overlay, notification access, POST_NOTIFICATIONS (Android 13+), and MIUI battery status before starting IslandOverlayService.',
      keyApis: [
        'ActivityResultContracts',
        'POST_NOTIFICATIONS',
        'IslandOverlayService.start',
      ],
      content: mainActivity,
    },
    {
      id: 'build-gradle',
      name: 'build.gradle.kts (app)',
      path: 'app/build.gradle.kts',
      folder: 'app',
      language: 'gradle',
      summary:
        'Module Gradle build script configured for Kotlin 1.9+/2.0, minSdk 26, targetSdk 35, DynamicAnimation spring physics, and Coroutines.',
      keyApis: ['dynamicanimation-ktx', 'kotlinx-coroutines-android', 'targetSdk = 35'],
      content: appBuildGradle,
    },
    {
      id: 'settings-gradle',
      name: 'settings.gradle.kts',
      path: 'settings.gradle.kts',
      folder: 'root',
      language: 'gradle',
      summary: 'Root Android Studio project settings configuring Google & MavenCentral repositories.',
      keyApis: ['rootProject.name', 'include(":app")'],
      content: settingsGradle,
    },
    {
      id: 'activity-main-xml',
      name: 'activity_main.xml',
      path: 'app/src/main/res/layout/activity_main.xml',
      folder: 'res/layout',
      language: 'xml',
      summary: 'Lightweight permission setup layout for configuring MIUI/HyperOS permissions on first launch.',
      keyApis: ['ScrollView', 'LinearLayout'],
      content: activityMainXml,
    },
    {
      id: 'themes-xml',
      name: 'themes.xml',
      path: 'app/src/main/res/values/themes.xml',
      folder: 'res/values',
      language: 'xml',
      summary: 'Material 3 dark slate system bar theme matching the onboarding screen.',
      keyApis: ['Theme.Material3.DayNight.NoActionBar'],
      content: themesXml,
    },
  ];
}
