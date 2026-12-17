import 'package:business_titans/Features/Auth/view/auth_widgets.dart';
import 'package:business_titans/Features/Auth/view/login_page.dart';
import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:business_titans/services/api.dart';
import 'package:business_titans/services/auth.dart';
import 'package:flutter/material.dart';

class ResetPassword extends StatefulWidget {
  final String resetCode;
  final String? email;
  const ResetPassword({super.key, required this.resetCode, this.email});

  @override
  State<ResetPassword> createState() => _ResetPasswordState();
}

class _ResetPasswordState extends State<ResetPassword> {
  final _form = GlobalKey<FormState>();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_form.currentState?.validate() ?? false)) return;
    setState(() => _busy = true);
    try {
      await AuthService.resetPassword(identifier: widget.email ?? '', code: widget.resetCode, newPassword: _password.text);
      if (!mounted) return;
      legacySnack(context, 'تم تغيير كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.');
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const Login()),
        (route) => route.isFirst,
      );
    } catch (e) {
      if (mounted) legacySnack(context, ApiException.from(e).message, error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: white,
      appBar: legacyAppBar(context, 'تغيير كلمة السر'),
      body: LegacyFormBody(
        children: [
          Text('اختر كلمة مرور جديدة من 8 أحرف على الأقل.', style: legacyText(size: 15, weight: FontWeight.w600, color: gray)),
          const SizedBox(height: 20),
          Form(
            key: _form,
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              PasswordField(controller: _password, hint: 'أدخل كلمة المرور الجديدة', isNew: true, action: TextInputAction.next),
              const SizedBox(height: 16),
              TextFormField(
                controller: _confirm,
                obscureText: true,
                textInputAction: TextInputAction.done,
                onFieldSubmitted: (_) => _submit(),
                style: legacyText(size: 18),
                decoration: legacyPillDecoration(hint: 'أعد كتابة كلمة المرور', prefixIcon: const Icon(Icons.lock_reset_rounded)),
                validator: (v) => v == _password.text ? null : 'كلمتا المرور غير متطابقتين',
              ),
            ]),
          ),
          const SizedBox(height: 30),
          LegacyButton(
            label: 'تغيير كلمة السر',
            icon: Icons.chevron_left_rounded,
            color: redpink,
            radius: 10,
            busy: _busy,
            onPressed: _submit,
          ),
        ],
      ),
    );
  }
}
