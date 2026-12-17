import 'package:business_titans/resources/app_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// 12500 -> "12,500 د.ج"
String fmtDa(num? v) {
  final n = (v ?? 0).round();
  final s = n.abs().toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');
  return '${n < 0 ? '-' : ''}$s د.ج';
}

/// Converts Arabic-Indic / Persian digits to Latin digits.
String latinDigits(String s) {
  const ar = '٠١٢٣٤٥٦٧٨٩';
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  final b = StringBuffer();
  for (final ch in s.split('')) {
    final i = ar.indexOf(ch);
    final j = fa.indexOf(ch);
    b.write(i >= 0 ? '$i' : j >= 0 ? '$j' : ch);
  }
  return b.toString();
}

/// Digits only, accepting Arabic-Indic digits typed on Arabic keyboards.
final digitsOnly = <TextInputFormatter>[
  TextInputFormatter.withFunction((oldV, newV) {
    final t = latinDigits(newV.text).replaceAll(RegExp(r'[^0-9]'), '');
    return TextEditingValue(text: t, selection: TextSelection.collapsed(offset: t.length));
  }),
];

void showMessage(BuildContext context, String message, {bool error = false}) {
  final m = ScaffoldMessenger.maybeOf(context);
  if (m == null) return;
  m.hideCurrentSnackBar();
  m.showSnackBar(SnackBar(
    backgroundColor: error ? Brand.coral : Brand.navyDeep,
    content: Row(children: [
      Icon(error ? Icons.error_outline_rounded : Icons.check_circle_outline_rounded, color: Colors.white, size: 20),
      const SizedBox(width: 10),
      Expanded(child: Text(message)),
    ]),
  ));
}

/// A filled button that shows a spinner and ignores taps while [busy].
class BusyButton extends StatelessWidget {
  final String label;
  final IconData? icon;
  final bool busy;
  final VoidCallback? onPressed;
  final Color? color;
  final Color? foreground;

  const BusyButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.busy = false,
    this.color,
    this.foreground,
  });

  @override
  Widget build(BuildContext context) {
    final fg = foreground ?? Colors.white;
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton(
        style: color == null ? null : ElevatedButton.styleFrom(backgroundColor: color, foregroundColor: fg),
        onPressed: busy ? null : onPressed,
        child: busy
            ? SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.6, color: Brand.navy))
            : Row(mainAxisSize: MainAxisSize.min, children: [
                if (icon != null) ...[Icon(icon, size: 20), const SizedBox(width: 8)],
                Flexible(child: Text(label, overflow: TextOverflow.ellipsis)),
              ]),
      ),
    );
  }
}

/// White rounded section with an optional icon title.
class SectionCard extends StatelessWidget {
  final String? title;
  final IconData? icon;
  final Widget child;
  final EdgeInsetsGeometry padding;

  const SectionCard({super.key, this.title, this.icon, required this.child, this.padding = const EdgeInsets.all(18)});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: Brand.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (title != null) ...[
            Row(children: [
              if (icon != null) ...[
                IconTile(icon: icon!, size: 34),
                const SizedBox(width: 10),
              ],
              Expanded(child: Text(title!, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: Brand.ink))),
            ]),
            const SizedBox(height: 16),
          ],
          child,
        ],
      ),
    );
  }
}

class IconTile extends StatelessWidget {
  final IconData icon;
  final double size;
  final Color background;
  final Color color;
  const IconTile({super.key, required this.icon, this.size = 40, this.background = Brand.navyTint, this.color = Brand.navy});

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(size * 0.3)),
        child: Icon(icon, color: color, size: size * 0.55),
      );
}

/// Label above a field, for forms.
class FieldLabel extends StatelessWidget {
  final String text;
  const FieldLabel(this.text, {super.key});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8, top: 4),
        child: Text(text, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Brand.ink)),
      );
}

/// Soft info/warning box.
class NoteBox extends StatelessWidget {
  final String text;
  final IconData icon;
  final Color background;
  final Color color;
  const NoteBox(this.text,
      {super.key, this.icon = Icons.info_outline_rounded, this.background = Brand.navyTint, this.color = Brand.navyDeep});

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(14)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, color: color, size: 20),
          const SizedBox(width: 10),
          Expanded(child: Text(text, style: TextStyle(color: color, fontSize: 14, height: 1.5))),
        ]),
      );
}
