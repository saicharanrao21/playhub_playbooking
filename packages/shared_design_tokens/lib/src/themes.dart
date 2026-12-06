import 'package:flutter/material.dart';
import 'colors.dart';
import 'spacing.dart';
import 'typography.dart';

abstract final class PlayHubTheme {
  static ThemeData customerDark() => _buildTheme(
        brightness: Brightness.dark,
        accent: PlayHubColors.primary,
        bg: PlayHubColors.darkBg,
        surface: PlayHubColors.darkSurface,
        border: PlayHubColors.darkBorder,
      );

  static ThemeData customerLight() => _buildTheme(
        brightness: Brightness.light,
        accent: PlayHubColors.primaryDeep,
        bg: PlayHubColors.lightBg,
        surface: PlayHubColors.lightSurface,
        border: PlayHubColors.lightBorder,
      );

  static ThemeData partnerDark() => _buildTheme(
        brightness: Brightness.dark,
        accent: PlayHubColors.partnerAccentBright,
        bg: PlayHubColors.darkBg,
        surface: PlayHubColors.darkSurface,
        border: PlayHubColors.darkBorder,
      );

  static ThemeData partnerLight() => _buildTheme(
        brightness: Brightness.light,
        accent: PlayHubColors.partnerAccent,
        bg: PlayHubColors.lightBg,
        surface: PlayHubColors.lightSurface,
        border: PlayHubColors.lightBorder,
      );

  static ThemeData _buildTheme({
    required Brightness brightness,
    required Color accent,
    required Color bg,
    required Color surface,
    required Color border,
  }) {
    final isDark = brightness == Brightness.dark;
    final textPrimary = isDark ? PlayHubColors.textLight : PlayHubColors.textDark;
    final textSecondary = isDark ? PlayHubColors.textLightSecondary : PlayHubColors.textDarkSecondary;

    final scheme = ColorScheme.fromSeed(
      seedColor: accent,
      brightness: brightness,
      primary: accent,
      surface: surface,
      error: PlayHubColors.error,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor: bg,
      textTheme: PlayHubTypography.buildTextTheme(textPrimary, textSecondary),
      appBarTheme: AppBarTheme(
        backgroundColor: bg,
        foregroundColor: textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(PlayHubSpacing.radiusLg),
          side: BorderSide(color: border, width: 1),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: isDark ? PlayHubColors.darkSurfaceElevated : PlayHubColors.lightSurfaceMuted,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(PlayHubSpacing.radiusMd),
          borderSide: BorderSide(color: border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(PlayHubSpacing.radiusMd),
          borderSide: BorderSide(color: border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(PlayHubSpacing.radiusMd),
          borderSide: BorderSide(color: accent, width: 1.6),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: accent,
          foregroundColor: isDark ? PlayHubColors.darkBg : Colors.white,
          minimumSize: const Size(0, 50),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(PlayHubSpacing.radiusMd),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: textPrimary,
          side: BorderSide(color: border),
          minimumSize: const Size(0, 48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(PlayHubSpacing.radiusMd),
          ),
        ),
      ),
      chipTheme: ChipThemeData(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(PlayHubSpacing.radiusPill),
          side: BorderSide(color: border),
        ),
      ),
      dividerTheme: DividerThemeData(color: border, thickness: 1, space: 1),
    );
  }
}
