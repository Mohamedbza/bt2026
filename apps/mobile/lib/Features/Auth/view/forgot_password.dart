import 'dart:async';

import 'package:business_titans/Features/Auth/view/reset_password.dart';
import 'package:business_titans/common/ui.dart' show digitsOnly, latinDigits;
import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:business_titans/services/api.dart';
import 'package:business_titans/services/auth.dart';
import 'package:flutter/material.dart';

/// Step 1: email → code sent. Step 2: 6-digit code → ResetPassword.
class ForgotPassword extends StatefulWidget {
  const ForgotPassword({super.key});

  @override
  State<ForgotPassword> createState() => _ForgotPasswordState();
}

class _ForgotPasswordState extends State<ForgotPassword> {
  final _emailForm = GlobalKey<FormState>();
  final _codeForm = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _code = TextEditingController();
  final _codeFocus = FocusNode();
  bool _busy = false;
  bool _codeSent = false;
  int _cooldown = 0;
  Timer? _timer;

  static final _emailRe = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$');

  @override
  void dispose() {
    _timer?.cancel();
    _email.dispose();
    _code.dispose();
    _codeFocus.dispose();
    super.dispose();
  }

  void _startCooldown() {
    _timer?.cancel();
    setState(() => _cooldown = 60);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return t.cancel();
      setState(() => _cooldown--);
      if (_cooldown <= 0) t.cancel();
    });
  }

  Future<void> _sendCode() async {
    if (!(_emailForm.currentState?.validate() ?? false)) return;
    setState(() => _busy = true);
    try {
      await AuthService.forgotPassword(_email.text.trim().toLowerCase());
      if (!mounted) return;
      setState(() => _codeSent = true);
      _startCooldown();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _codeFocus.requestFocus();
      });
      legacySnack(context, 'أرسلنا رمزًا من 6 أرقام إلى بريدك. تحقق أيضًا من مجلد الرسائل غير المرغوب فيها.');
    } catch (e) {
      if (mounted) legacySnack(context, ApiException.from(e).message, error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _verify() async {
    if (!(_codeForm.currentState?.validate() ?? false)) return;
    final code = latinDigits(_code.text.trim());
    final email = _email.text.trim().toLowerCase();
    // The code is checked together with the new password (one request, so it
    // cannot be probed separately).
    Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => ResetPassword(resetCode: code, email: email)));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FA),
      appBar: legacyAppBar(context, 'استرداد كلمة المرور', background: violet1, foreground: Colors.white),
      body: LegacyFormBody(
        padding: const EdgeInsets.all(20),
        children: [
          // header
          LegacyCard(
            child: Column(children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(color: violet1.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(12)),
                child: Icon(Icons.lock_reset_rounded, size: 48, color: violet1),
              ),
              const SizedBox(height: 16),
              Text('نسيت كلمة المرور؟', textAlign: TextAlign.center, style: legacyText(size: 24)),
              const SizedBox(height: 8),
              Text(
                _codeSent
                    ? 'أدخل الرمز المرسل إلى ${_email.text.trim()}'
                    : 'أدخل بريدك الإلكتروني وسنرسل لك رمزاً سرياً لإعادة تعيين كلمة المرور',
                textAlign: TextAlign.center,
                style: legacyText(weight: FontWeight.normal, color: Colors.black54, height: 1.5),
              ),
            ]),
          ),
          const SizedBox(height: 20),
          // email
          LegacyCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              LegacyCardHeader(icon: Icons.email_rounded, title: 'البريد الإلكتروني', color: maincolor),
              const SizedBox(height: 16),
              Form(
                key: _emailForm,
                child: TextFormField(
                  controller: _email,
                  enabled: !_codeSent,
                  keyboardType: TextInputType.emailAddress,
                  textDirection: TextDirection.ltr,
                  autofillHints: const [AutofillHints.email],
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: (_) => _sendCode(),
                  decoration: legacySoftDecoration(
                    hint: 'أدخل بريدك الإلكتروني',
                    accent: maincolor,
                    enabled: !_codeSent,
                    prefixIcon: Icon(Icons.email_outlined, color: _codeSent ? Colors.grey : maincolor),
                    suffixIcon: _codeSent ? Icon(Icons.check_circle, color: greenN, size: 20) : null,
                  ),
                  validator: (v) => _emailRe.hasMatch((v ?? '').trim()) ? null : 'أدخل بريدًا إلكترونيًا صحيحًا',
                ),
              ),
              const SizedBox(height: 18),
              LegacyButton(
                label: _codeSent ? 'تم الإرسال' : 'إرسال الرمز السري',
                icon: Icons.send_rounded,
                radius: 12,
                busy: _busy && !_codeSent,
                onPressed: _codeSent ? null : _sendCode,
              ),
              if (_codeSent)
                Wrap(alignment: WrapAlignment.center, children: [
                  TextButton(
                    onPressed: _busy || _cooldown > 0 ? null : _sendCode,
                    child: Text(_cooldown > 0 ? 'إعادة الإرسال بعد $_cooldown ث' : 'إعادة إرسال الرمز',
                        style: legacyText(size: 14, color: _busy || _cooldown > 0 ? Colors.grey : maincolor)),
                  ),
                  TextButton(
                    onPressed: _busy
                        ? null
                        : () => setState(() {
                              _codeSent = false;
                              _code.clear();
                            }),
                    child: Text('تغيير البريد', style: legacyText(size: 14, color: _busy ? Colors.grey : maincolor)),
                  ),
                ]),
            ]),
          ),
          const SizedBox(height: 20),
          // code
          LegacyCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              LegacyCardHeader(icon: Icons.security_rounded, title: 'الرمز السري', color: redpink),
              const SizedBox(height: 16),
              Form(
                key: _codeForm,
                child: TextFormField(
                  controller: _code,
                  enabled: _codeSent,
                  focusNode: _codeFocus,
                  keyboardType: TextInputType.number,
                  textAlign: TextAlign.center,
                  textDirection: TextDirection.ltr,
                  maxLength: 6,
                  autofillHints: const [AutofillHints.oneTimeCode],
                  inputFormatters: digitsOnly,
                  style: const TextStyle(fontSize: 22, letterSpacing: 8, fontWeight: FontWeight.w800),
                  onFieldSubmitted: (_) => _verify(),
                  decoration: legacySoftDecoration(
                    hint: _codeSent ? 'أدخل الرمز المكون من 6 أرقام' : 'يرجى إرسال الرمز أولاً',
                    accent: redpink,
                    enabled: _codeSent,
                    prefixIcon: Icon(Icons.lock_outline_rounded, color: _codeSent ? redpink : Colors.grey),
                  ),
                  validator: (v) => latinDigits((v ?? '').trim()).length == 6 ? null : 'الرمز مكون من 6 أرقام',
                ),
              ),
              const SizedBox(height: 18),
              LegacyButton(
                label: 'التحقق من الرمز',
                icon: Icons.verified_rounded,
                radius: 12,
                color: redpink,
                busy: _busy && _codeSent,
                onPressed: _codeSent ? _verify : null,
              ),
            ]),
          ),
          const SizedBox(height: 24),
          // help
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: maincolor.withValues(alpha: 0.05),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: maincolor.withValues(alpha: 0.1)),
            ),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Icon(Icons.info_outline_rounded, color: maincolor, size: 20),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'سيتم إرسال رمز مكون من 6 أرقام إلى بريدك الإلكتروني، وهو صالح لمدة 10 دقائق. تأكد من فحص مجلد الرسائل غير المرغوب فيها.',
                  style: legacyText(size: 14, weight: FontWeight.normal, color: maincolor, height: 1.4),
                ),
              ),
            ]),
          ),
        ],
      ),
    );
  }
}
