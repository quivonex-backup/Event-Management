import 'package:cupertino_ui/cupertino_ui.dart'
    show CupertinoPageTransitionsBuilder;
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// Which side of the app is showing. Each side keeps the website's palette.
enum AppSide { customer, supplier, admin }

/// Colours Material's [ColorScheme] has no slot for.
@immutable
class AppColors extends ThemeExtension<AppColors> {
  const AppColors({
    required this.success,
    required this.warning,
    required this.info,
    required this.star,
    required this.headerStart,
    required this.headerEnd,
    required this.headerAccent,
    required this.muted,
    required this.line,
    required this.chart,
  });

  final Color success;
  final Color warning;
  final Color info;
  final Color star;

  /// Gradient of the dark header panels, and the highlight used on it.
  final Color headerStart;
  final Color headerEnd;
  final Color headerAccent;
  final Color muted;
  final Color line;

  /// Series colours for charts, in order.
  final List<Color> chart;

  LinearGradient get header => LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [headerStart, headerEnd],
  );

  @override
  AppColors copyWith() => this;

  @override
  AppColors lerp(AppColors? other, double t) =>
      other == null || t < .5 ? this : other;
}

extension AppThemeContext on BuildContext {
  ThemeData get theme => Theme.of(this);
  ColorScheme get scheme => Theme.of(this).colorScheme;
  TextTheme get text => Theme.of(this).textTheme;
  AppColors get colors => Theme.of(this).extension<AppColors>()!;
}

abstract final class AppTheme {
  static const radius = 16.0;
  static const _display = 'PlusJakartaSans';
  static const _body = 'Inter';

  /// Serif used for the few emotional headlines, like the website's hero.
  static const serif = 'Fraunces';

  static ThemeData of(AppSide side, Brightness brightness) {
    final dark = brightness == Brightness.dark;
    final (primary, container, headerStart, headerEnd, accent) = switch (side) {
      AppSide.customer => (
        dark ? const Color(0xFFFF7AAC) : const Color(0xFFD81F69),
        dark ? const Color(0xFF5A1735) : const Color(0xFFFDE7F0),
        const Color(0xFFB4245D),
        const Color(0xFF7A143E),
        const Color(0xFFFDE68A),
      ),
      AppSide.supplier => (
        dark ? const Color(0xFFE9A0BC) : const Color(0xFF95345B),
        dark ? const Color(0xFF542238) : const Color(0xFFF8E9EF),
        const Color(0xFF8A3055),
        const Color(0xFF571A35),
        const Color(0xFFFFDFA3),
      ),
      AppSide.admin => (
        dark ? const Color(0xFFB9B4F2) : const Color(0xFF453C8C),
        dark ? const Color(0xFF322C66) : const Color(0xFFECEAFB),
        const Color(0xFF3B3378),
        const Color(0xFF211C48),
        const Color(0xFFF7B7D0),
      ),
    };

    final surface = dark ? const Color(0xFF1D1925) : Colors.white;
    final background = dark ? const Color(0xFF14111B) : const Color(0xFFFBF8FA);
    final ink = dark ? const Color(0xFFF3EFF6) : const Color(0xFF1E1B2E);
    final muted = dark ? const Color(0xFFABA3B8) : const Color(0xFF6A6478);
    final line = dark ? const Color(0xFF342E41) : const Color(0xFFEBE3EA);
    final soft = dark ? const Color(0xFF272231) : const Color(0xFFF5F0F4);

    final scheme =
        ColorScheme.fromSeed(
          seedColor: headerStart,
          brightness: brightness,
        ).copyWith(
          primary: primary,
          onPrimary: dark ? const Color(0xFF2A0A18) : Colors.white,
          primaryContainer: container,
          onPrimaryContainer: dark ? const Color(0xFFFFE3EE) : headerEnd,
          secondaryContainer: container,
          onSecondaryContainer: dark ? const Color(0xFFFFE3EE) : headerEnd,
          surface: surface,
          onSurface: ink,
          onSurfaceVariant: muted,
          surfaceContainerLowest: surface,
          surfaceContainerLow: surface,
          surfaceContainer: soft,
          surfaceContainerHigh: soft,
          surfaceContainerHighest: soft,
          surfaceTint: Colors.transparent,
          outline: dark ? const Color(0xFF6B6379) : const Color(0xFF9A92A6),
          outlineVariant: line,
          error: dark ? const Color(0xFFFF8A80) : const Color(0xFFC62828),
          onError: dark ? const Color(0xFF3B0A08) : Colors.white,
        );

    TextStyle display(double size, FontWeight weight, [double height = 1.25]) =>
        TextStyle(
          fontFamily: _display,
          fontSize: size,
          fontWeight: weight,
          height: height,
          letterSpacing: size >= 20 ? -.4 : -.1,
          color: ink,
        );
    TextStyle body(double size, FontWeight weight, [Color? color]) => TextStyle(
      fontFamily: _body,
      fontSize: size,
      fontWeight: weight,
      height: 1.45,
      color: color ?? ink,
    );

    final text = TextTheme(
      displaySmall: display(32, FontWeight.w700, 1.15),
      headlineLarge: display(28, FontWeight.w700, 1.2),
      headlineMedium: display(24, FontWeight.w700, 1.2),
      headlineSmall: display(21, FontWeight.w700),
      titleLarge: display(18, FontWeight.w700),
      titleMedium: display(15.5, FontWeight.w600, 1.35),
      titleSmall: display(14, FontWeight.w600, 1.35),
      bodyLarge: body(16, FontWeight.w400),
      bodyMedium: body(14.5, FontWeight.w400),
      bodySmall: body(13, FontWeight.w400, muted),
      labelLarge: body(14.5, FontWeight.w600),
      labelMedium: body(12.5, FontWeight.w600),
      labelSmall: body(11.5, FontWeight.w600),
    );

    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(12),
    );
    OutlineInputBorder border(Color color, [double width = 1]) =>
        OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: color, width: width),
        );

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor: background,
      fontFamily: _body,
      textTheme: text,
      splashFactory: InkSparkle.splashFactory,
      dividerTheme: DividerThemeData(color: line, space: 1, thickness: 1),
      appBarTheme: AppBarTheme(
        backgroundColor: background,
        foregroundColor: ink,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: text.titleLarge,
        shape: Border(bottom: BorderSide(color: line)),
        systemOverlayStyle: dark
            ? SystemUiOverlayStyle.light
            : SystemUiOverlayStyle.dark,
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(radius),
          side: BorderSide(color: line),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(64, 50),
          padding: const EdgeInsets.symmetric(horizontal: 20),
          textStyle: text.labelLarge,
          shape: shape,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(64, 50),
          padding: const EdgeInsets.symmetric(horizontal: 18),
          foregroundColor: primary,
          side: BorderSide(color: line, width: 1.2),
          textStyle: text.labelLarge,
          shape: shape,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          minimumSize: const Size(48, 44),
          textStyle: text.labelLarge,
          shape: shape,
        ),
      ),
      inputDecorationTheme: InputDecorationThemeData(
        filled: true,
        fillColor: surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 14,
          vertical: 15,
        ),
        border: border(line),
        enabledBorder: border(line),
        disabledBorder: border(line),
        focusedBorder: border(primary, 1.6),
        errorBorder: border(scheme.error),
        focusedErrorBorder: border(scheme.error, 1.6),
        labelStyle: body(14.5, FontWeight.w400, muted),
        hintStyle: body(14.5, FontWeight.w400, scheme.outline),
        helperStyle: body(12.5, FontWeight.w400, muted),
        helperMaxLines: 3,
        errorMaxLines: 3,
      ),
      chipTheme: ChipThemeData(
        backgroundColor: surface,
        selectedColor: container,
        side: BorderSide(color: line),
        labelStyle: body(13.5, FontWeight.w500),
        shape: const StadiumBorder(),
        showCheckmark: false,
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surface,
        indicatorColor: container,
        elevation: 0,
        height: 68,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => body(
            11.5,
            states.contains(WidgetState.selected)
                ? FontWeight.w700
                : FontWeight.w500,
            states.contains(WidgetState.selected) ? primary : muted,
          ),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            size: 23,
            color: states.contains(WidgetState.selected) ? primary : muted,
          ),
        ),
      ),
      navigationRailTheme: NavigationRailThemeData(
        backgroundColor: surface,
        indicatorColor: container,
        selectedIconTheme: IconThemeData(color: primary),
        unselectedIconTheme: IconThemeData(color: muted),
        selectedLabelTextStyle: body(12, FontWeight.w700, primary),
        unselectedLabelTextStyle: body(12, FontWeight.w500, muted),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: surface,
        showDragHandle: true,
        dragHandleColor: line,
        constraints: const BoxConstraints(maxWidth: 640),
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: surface,
        titleTextStyle: text.titleLarge,
        contentTextStyle: body(14.5, FontWeight.w400, muted),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: dark
            ? const Color(0xFFF3EFF6)
            : const Color(0xFF2A2538),
        contentTextStyle: body(
          14,
          FontWeight.w500,
          dark ? const Color(0xFF1E1B2E) : Colors.white,
        ),
        shape: shape,
      ),
      listTileTheme: ListTileThemeData(
        iconColor: muted,
        titleTextStyle: body(15, FontWeight.w500),
        subtitleTextStyle: body(13, FontWeight.w400, muted),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16),
        minVerticalPadding: 12,
      ),
      tabBarTheme: TabBarThemeData(
        labelColor: primary,
        unselectedLabelColor: muted,
        labelStyle: body(14, FontWeight.w600),
        unselectedLabelStyle: body(14, FontWeight.w500),
        dividerColor: line,
        indicatorSize: TabBarIndicatorSize.label,
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: primary,
        linearTrackColor: soft,
      ),
      pageTransitionsTheme: const PageTransitionsTheme(
        builders: {
          TargetPlatform.android: FadeForwardsPageTransitionsBuilder(),
          TargetPlatform.iOS: CupertinoPageTransitionsBuilder(),
        },
      ),
      extensions: [
        AppColors(
          success: dark ? const Color(0xFF6DD58C) : const Color(0xFF157A3C),
          warning: dark ? const Color(0xFFFFB95C) : const Color(0xFFB45F06),
          info: dark ? const Color(0xFF7CC4F0) : const Color(0xFF036DA4),
          star: const Color(0xFFE8A317),
          headerStart: headerStart,
          headerEnd: headerEnd,
          headerAccent: accent,
          muted: muted,
          line: line,
          chart: dark
              ? const [
                  Color(0xFFEE6C9A),
                  Color(0xFF5AA9E6),
                  Color(0xFFE0A23B),
                  Color(0xFF4DB6A0),
                  Color(0xFFA99BF0),
                ]
              : const [
                  Color(0xFFC93A72),
                  Color(0xFF2478B5),
                  Color(0xFFB9770E),
                  Color(0xFF1E8A74),
                  Color(0xFF6A5BC4),
                ],
        ),
      ],
    );
  }
}
