import 'package:business_titans/Colors/colors.dart';
import 'package:flutter/material.dart';

/// Shared pieces for the restored (pre-redesign) look of the auth, onboarding,
/// settings and notifications screens. The app runs RTL, so everything here
/// uses directional values instead of the old hard-coded right alignment.

const legacyFont = 'Beiruti';

/// Widest a form gets on tablets / landscape.
const legacyMaxFormWidth = 480.0;

TextStyle legacyText({double size = 16, FontWeight weight = FontWeight.bold, Color? color, double? height}) =>
    TextStyle(fontFamily: legacyFont, fontSize: size, fontWeight: weight, color: color ?? Colors.black87, height: height);

/// White page whose body scrolls with the keyboard, stays inside the safe area,
/// is capped at [legacyMaxFormWidth] and still fills the screen when short, so
/// a [Spacer] in [children] pushes the buttons to the bottom like the old pages.
class LegacyFormBody extends StatelessWidget {
  final List<Widget> children;
  final EdgeInsets padding;
  final CrossAxisAlignment crossAxisAlignment;

  const LegacyFormBody({
    super.key,
    required this.children,
    this.padding = const EdgeInsets.fromLTRB(20, 20, 20, 24),
    this.crossAxisAlignment = CrossAxisAlignment.stretch,
  });

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: LayoutBuilder(
        builder: (context, c) => SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: padding,
          child: Center(
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: legacyMaxFormWidth,
                minHeight: (c.maxHeight - padding.vertical).clamp(0, double.infinity),
              ),
              child: IntrinsicHeight(
                child: Column(crossAxisAlignment: crossAxisAlignment, children: children),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Old-style white app bar: centred bold title, black back arrow on the start side.
PreferredSizeWidget legacyAppBar(BuildContext context, String title,
    {Color background = Colors.white, Color foreground = Colors.black, List<Widget>? actions}) {
  return AppBar(
    backgroundColor: background,
    surfaceTintColor: background,
    scrolledUnderElevation: 0,
    elevation: 0,
    centerTitle: true,
    automaticallyImplyLeading: false,
    leading: Navigator.of(context).canPop()
        ? IconButton(
            tooltip: 'رجوع',
            onPressed: () => Navigator.maybePop(context),
            // mirrored in RTL -> points right, like the old arrow_forward_ios
            icon: Icon(Icons.arrow_back_ios_new_rounded, color: foreground, size: 20),
          )
        : null,
    title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: legacyText(size: 18, color: foreground)),
    actions: actions,
  );
}

/// The old 60px rounded-15 filled button (now a min height, so it grows with text scale).
class LegacyButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final bool busy;
  final bool outlined;
  final Color? color;
  final IconData? icon;
  final double radius;

  const LegacyButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.busy = false,
    this.outlined = false,
    this.color,
    this.icon,
    this.radius = 15,
  });

  @override
  Widget build(BuildContext context) {
    final c = color ?? maincolor;
    final fg = outlined ? c : Colors.white;
    final child = busy
        ? SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: fg))
        : Row(mainAxisSize: MainAxisSize.min, children: [
            if (icon != null) ...[Icon(icon, size: 20, color: fg), const SizedBox(width: 8)],
            Flexible(
              child: Text(label,
                  textAlign: TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: legacyText(size: 18, color: fg)),
            ),
          ]);
    final style = TextButton.styleFrom(
      backgroundColor: outlined ? Colors.white : c,
      disabledBackgroundColor: outlined ? Colors.white : Colors.grey[300],
      foregroundColor: fg,
      minimumSize: const Size.fromHeight(58),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(radius),
        side: outlined ? BorderSide(color: c, width: 2) : BorderSide.none,
      ),
    );
    return TextButton(style: style, onPressed: busy ? null : onPressed, child: child);
  }
}

/// The old pill-shaped (radius 40) outlined field decoration.
InputDecoration legacyPillDecoration({
  required String hint,
  Widget? prefixIcon,
  Widget? suffixIcon,
  double radius = 40,
  String? helperText,
  double hintSize = 16,
}) {
  final border = OutlineInputBorder(
    borderRadius: BorderRadius.circular(radius),
    borderSide: BorderSide(color: Colors.grey.shade400),
  );
  return InputDecoration(
    hintText: hint,
    hintStyle: legacyText(size: hintSize, color: Colors.black38),
    hintMaxLines: 1,
    helperText: helperText,
    helperMaxLines: 2,
    errorMaxLines: 2,
    filled: false,
    isDense: false,
    contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
    prefixIcon: prefixIcon,
    suffixIcon: suffixIcon,
    border: border,
    enabledBorder: border,
    focusedBorder: border.copyWith(borderSide: BorderSide(color: maincolor, width: 1.6)),
    errorBorder: border.copyWith(borderSide: BorderSide(color: redpink)),
    focusedErrorBorder: border.copyWith(borderSide: BorderSide(color: redpink, width: 1.6)),
  );
}

/// The old underlined field (phone number row).
InputDecoration legacyUnderlineDecoration({required String hint, String? helperText}) {
  final b = UnderlineInputBorder(borderSide: BorderSide(color: maincolor));
  return InputDecoration(
    hintText: hint,
    hintStyle: legacyText(size: 16, color: Colors.black38),
    helperText: helperText,
    errorMaxLines: 2,
    counterText: '',
    filled: false,
    contentPadding: const EdgeInsets.symmetric(vertical: 12),
    border: b,
    enabledBorder: b,
    focusedBorder: UnderlineInputBorder(borderSide: BorderSide(color: maincolor, width: 2)),
  );
}

/// Flag + "+213" with the purple underline, as in the old DzWidget, but sized
/// to fit narrow phones.
class LegacyDzPrefix extends StatelessWidget {
  const LegacyDzPrefix({super.key});

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Container(
        padding: const EdgeInsets.only(bottom: 8, top: 6),
        decoration: BoxDecoration(border: Border(bottom: BorderSide(color: maincolor, width: 1.8))),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(3),
            child: Image.asset('assets/dzflag.png', width: 40, height: 26, fit: BoxFit.cover),
          ),
          const SizedBox(width: 6),
          const Text('+213', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14, fontFamily: 'Ubuntu')),
        ]),
      ),
    );
  }
}

/// White rounded card with a soft shadow (forgot-password / notifications style).
class LegacyCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color color;
  const LegacyCard({super.key, required this.child, this.padding = const EdgeInsets.all(20), this.color = Colors.white});

  @override
  Widget build(BuildContext context) => Container(
        padding: padding,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, 4))],
        ),
        child: child,
      );
}

/// Small tinted square icon + bold title, used as a card header.
class LegacyCardHeader extends StatelessWidget {
  final IconData icon;
  final String title;
  final Color color;
  const LegacyCardHeader({super.key, required this.icon, required this.title, required this.color});

  @override
  Widget build(BuildContext context) => Row(children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(color: color.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
          child: Icon(icon, color: color, size: 20),
        ),
        const SizedBox(width: 12),
        Expanded(child: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: legacyText(size: 18))),
      ]);
}

/// Filled grey field with rounded-12 corners (forgot-password style).
InputDecoration legacySoftDecoration({
  required String hint,
  required Color accent,
  Widget? prefixIcon,
  Widget? suffixIcon,
  bool enabled = true,
}) {
  final none = OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none);
  return InputDecoration(
    hintText: hint,
    hintMaxLines: 1,
    hintStyle: TextStyle(fontFamily: legacyFont, fontSize: 16, color: Colors.grey[400]),
    filled: true,
    fillColor: enabled ? Colors.grey[50] : Colors.grey[100],
    counterText: '',
    errorMaxLines: 2,
    border: none,
    enabledBorder: none,
    disabledBorder: none,
    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: accent, width: 2)),
    errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: redpink)),
    focusedErrorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: redpink, width: 2)),
    prefixIcon: prefixIcon,
    suffixIcon: suffixIcon,
  );
}

/// Old-style snack bar (floating, rounded, green / red).
void legacySnack(BuildContext context, String message, {bool error = false}) {
  final m = ScaffoldMessenger.maybeOf(context);
  if (m == null) return;
  m.hideCurrentSnackBar();
  m.showSnackBar(SnackBar(
    content: Text(message, style: legacyText(size: 15, weight: FontWeight.w600, color: Colors.white)),
    backgroundColor: error ? redpink : greenN,
    behavior: SnackBarBehavior.floating,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
  ));
}
