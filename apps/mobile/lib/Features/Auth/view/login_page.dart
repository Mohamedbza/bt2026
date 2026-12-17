import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/Auth/view/auth_widgets.dart';
import 'package:business_titans/Features/Auth/view/forgot_password.dart';
import 'package:business_titans/Features/Auth/view/signup_page.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:business_titans/services/auth.dart';
import 'package:flutter/material.dart';

class Login extends StatefulWidget {
  const Login({super.key});

  @override
  State<Login> createState() => _LoginState();
}

class _LoginState extends State<Login> {
  final _formKey = GlobalKey<FormState>();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _auth = AuthService();
  bool _busy = false;

  @override
  void dispose() {
    _phone.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _login() async {
    FocusScope.of(context).unfocus();
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _busy = true);
    await _auth.signInClient(context: context, phone: normalizePhone(_phone.text)!, password: _password.text);
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: white,
      appBar: Navigator.of(context).canPop() ? legacyAppBar(context, '') : null,
      body: LegacyFormBody(
        children: [
          const SizedBox(height: 20),
          Text('تسجيل الدخول الى منصة بيزنس تايتنس', style: legacyText(size: 20)),
          const SizedBox(height: 6),
          Text('شكرا لانضمامك لنا، من فضلك قم بتسجيل الدخول',
              textAlign: TextAlign.center, style: legacyText(size: 14, color: gray)),
          const SizedBox(height: 48),
          Form(
            key: _formKey,
            child: AutofillGroup(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                PhoneField(controller: _phone),
                const SizedBox(height: 20),
                PasswordField(controller: _password, onSubmitted: _login),
              ]),
            ),
          ),
          const SizedBox(height: 10),
          Center(
            child: TextButton(
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ForgotPassword())),
              child: Text('هل نسيت كلمة المرور؟', style: legacyText(color: maincolor)),
            ),
          ),
          const Spacer(),
          const SizedBox(height: 24),
          LegacyButton(label: 'تسجيل الدخول', busy: _busy, onPressed: _login),
          const SizedBox(height: 12),
          Center(
            child: TextButton(
              onPressed: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const Register())),
              child: Text('أليس لديك حساب؟ أنشئ حسابًا', style: legacyText(size: 14, color: maincolor)),
            ),
          ),
        ],
      ),
    );
  }
}
