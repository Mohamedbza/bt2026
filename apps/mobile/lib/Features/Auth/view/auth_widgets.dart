import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:flutter/material.dart';

/// Algerian phone number row in the old look: flag + "+213" on the left, an
/// underlined field next to it. Accepts 0XXXXXXXXX or the 9 digits.
class PhoneField extends StatelessWidget {
  final TextEditingController controller;
  final TextInputAction action;
  const PhoneField({super.key, required this.controller, this.action = TextInputAction.next});

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const LegacyDzPrefix(),
        const SizedBox(width: 14),
        Expanded(
          child: TextFormField(
            controller: controller,
            keyboardType: TextInputType.phone,
            textInputAction: action,
            autofillHints: const [AutofillHints.telephoneNumberNational],
            maxLength: 10,
            textAlign: TextAlign.right,
            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold, letterSpacing: 1),
            decoration: legacyUnderlineDecoration(hint: 'رقم الهاتف'),
            validator: (v) => normalizePhone(v ?? '') == null ? 'أدخل رقم هاتف صحيحًا (9 أرقام بعد 0)' : null,
          ),
        ),
      ]),
    );
  }
}

/// "0551234567", "551234567", "+213551234567" or Arabic digits -> "0551234567"; null if invalid.
String? normalizePhone(String raw) {
  const ar = '٠١٢٣٤٥٦٧٨٩';
  var d = raw.split('').map((c) => ar.contains(c) ? '${ar.indexOf(c)}' : c).join().replaceAll(RegExp(r'[^0-9]'), '');
  if (d.startsWith('213')) d = d.substring(3);
  if (d.length == 10 && d.startsWith('0')) d = d.substring(1);
  if (d.length != 9 || !RegExp(r'^[5-7]').hasMatch(d)) return null;
  return '0$d'; // the API stores and expects 0XXXXXXXXX
}

class PasswordField extends StatefulWidget {
  final TextEditingController controller;
  final String hint;
  final bool isNew;
  final TextInputAction action;
  final VoidCallback? onSubmitted;
  const PasswordField({
    super.key,
    required this.controller,
    this.hint = 'أدخل كلمة المرور',
    this.isNew = false,
    this.action = TextInputAction.done,
    this.onSubmitted,
  });

  @override
  State<PasswordField> createState() => _PasswordFieldState();
}

class _PasswordFieldState extends State<PasswordField> {
  bool _visible = false;

  @override
  Widget build(BuildContext context) {
    return TextFormField(
      controller: widget.controller,
      obscureText: !_visible,
      textInputAction: widget.action,
      autofillHints: [widget.isNew ? AutofillHints.newPassword : AutofillHints.password],
      onFieldSubmitted: (_) => widget.onSubmitted?.call(),
      style: legacyText(size: 18),
      decoration: legacyPillDecoration(
        hint: widget.hint,
        // RTL: prefix sits on the right (lock), suffix on the left (eye) - as before
        prefixIcon: const Icon(Icons.lock),
        suffixIcon: IconButton(
          tooltip: _visible ? 'إخفاء' : 'إظهار',
          icon: Icon(_visible ? Icons.visibility : Icons.visibility_off),
          onPressed: () => setState(() => _visible = !_visible),
        ),
      ),
      validator: (v) {
        final s = v ?? '';
        if (s.isEmpty) return 'أدخل كلمة المرور';
        if (widget.isNew && s.length < 8) return 'كلمة المرور 8 أحرف على الأقل';
        return null;
      },
    );
  }
}
