import 'package:flutter/material.dart';

/// Colours for the shared widgets (checkout sheet, dialogs), matched to the original app palette
/// in lib/Colors/colors.dart so they sit naturally inside the original screens.
class Brand {
  static const navy = Color(0xFF5932EA); // original app purple (89, 50, 234)
  static const navyDeep = Color(0xFF14155D); // original violet1
  static const navyTint = Color(0xFFEDE8FD);
  static const amber = Color(0xFFF3B059);
  static const amberInk = Color(0xFF3D2400);
  static const amberSoft = Color(0xFFFDF1DE);
  static const mint = Color(0xFF2E9E58); // original greenN, darkened for text contrast
  static const mintSoft = Color(0xFFE3F4EC);
  static const coral = Color(0xFFF6143A); // original redpink
  static const coralSoft = Color(0xFFFBE7E3);
  static const ink = Color(0xFF14213D);
  static const ink2 = Color(0xFF4A5672);
  static const ink3 = Color(0xFF8A93A8);
  static const surface = Colors.white;
  static const page = Color(0xFFF4F6FB);
  static const line = Color(0xFFE2E7F1);

  static const font = 'Beiruti';
}

class AppTheme {
  static ThemeData light() {
    final scheme = ColorScheme.fromSeed(
      seedColor: Brand.navy,
      primary: Brand.navy,
      onPrimary: Colors.white,
      secondary: Brand.amber,
      onSecondary: Brand.amberInk,
      error: Brand.coral,
      surface: Brand.surface,
      brightness: Brightness.light,
    );
    final radius = BorderRadius.circular(14);
    const minSize = Size(64, 52);
    const label = TextStyle(fontFamily: Brand.font, fontSize: 16, fontWeight: FontWeight.w700);

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      primaryColor: Brand.navy,
      fontFamily: Brand.font,
      scaffoldBackgroundColor: Brand.page,
      splashFactory: InkRipple.splashFactory,
      appBarTheme: const AppBarTheme(
        backgroundColor: Brand.surface,
        foregroundColor: Brand.ink,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 1,
        centerTitle: true,
        titleTextStyle: TextStyle(fontFamily: Brand.font, fontSize: 19, fontWeight: FontWeight.w800, color: Brand.ink),
      ),
      textTheme: const TextTheme(
        headlineSmall: TextStyle(fontWeight: FontWeight.w800, color: Brand.ink),
        titleLarge: TextStyle(fontWeight: FontWeight.w800, color: Brand.ink),
        titleMedium: TextStyle(fontWeight: FontWeight.w700, color: Brand.ink),
        bodyLarge: TextStyle(color: Brand.ink),
        bodyMedium: TextStyle(color: Brand.ink2),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: Brand.navy,
          foregroundColor: Colors.white,
          disabledBackgroundColor: Brand.navyTint,
          disabledForegroundColor: Brand.ink3,
          minimumSize: minSize,
          elevation: 0,
          textStyle: label,
          shape: RoundedRectangleBorder(borderRadius: radius),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: Brand.navy,
          foregroundColor: Colors.white,
          minimumSize: minSize,
          textStyle: label,
          shape: RoundedRectangleBorder(borderRadius: radius),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          backgroundColor: Brand.navyTint,
          foregroundColor: Brand.navyDeep,
          side: BorderSide.none,
          minimumSize: minSize,
          textStyle: label,
          shape: RoundedRectangleBorder(borderRadius: radius),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: Brand.navy,
          textStyle: label.copyWith(fontSize: 15),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        // Not filled by default: the original screens draw their own rounded
        // boxes around borderless fields, and a theme fill showed as a square
        // block inside them. Fields that want a fill set filled: true.
        filled: false,
        fillColor: Brand.surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        hintStyle: const TextStyle(color: Brand.ink3),
        labelStyle: const TextStyle(color: Brand.ink2),
        floatingLabelStyle: const TextStyle(color: Brand.navy, fontWeight: FontWeight.w700),
        prefixIconColor: Brand.ink3,
        suffixIconColor: Brand.ink3,
        border: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: Brand.line)),
        enabledBorder: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: Brand.line)),
        focusedBorder: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: Brand.navy, width: 1.6)),
        errorBorder: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: Brand.coral)),
        focusedErrorBorder: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: Brand.coral, width: 1.6)),
        errorStyle: const TextStyle(color: Brand.coral),
      ),
      cardTheme: CardThemeData(
        color: Brand.surface,
        surfaceTintColor: Colors.transparent,
        // Original app look: soft shadow, no outline.
        elevation: 2,
        shadowColor: Colors.black26,
        margin: const EdgeInsets.all(4),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: Brand.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        titleTextStyle: const TextStyle(fontFamily: Brand.font, fontSize: 19, fontWeight: FontWeight.w800, color: Brand.ink),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: Brand.surface,
        surfaceTintColor: Colors.transparent,
        showDragHandle: true,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: Brand.navyDeep,
        contentTextStyle: const TextStyle(fontFamily: Brand.font, fontSize: 15, color: Colors.white),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: Brand.surface,
        selectedColor: Brand.navy,
        side: const BorderSide(color: Brand.line),
        labelStyle: const TextStyle(fontFamily: Brand.font, fontWeight: FontWeight.w600, color: Brand.ink),
        secondaryLabelStyle: const TextStyle(fontFamily: Brand.font, fontWeight: FontWeight.w700, color: Colors.white),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(color: Brand.navy),
      dividerTheme: const DividerThemeData(color: Brand.line, thickness: 1, space: 1),
      iconTheme: const IconThemeData(color: Brand.ink2),
    );
  }
}
