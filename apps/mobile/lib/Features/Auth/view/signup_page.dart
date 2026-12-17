import 'package:business_titans/Features/Auth/view/auth_widgets.dart';
import 'package:business_titans/Features/Auth/view/login_page.dart';
import 'package:business_titans/Features/settings/view/terms_conditions.dart';
import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:business_titans/services/auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

class Register extends StatefulWidget {
  const Register({super.key});

  @override
  State<Register> createState() => _RegisterState();
}

class _RegisterState extends State<Register> {
  final _formKey = GlobalKey<FormState>();
  final _username = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _phone = TextEditingController();
  final _referral = TextEditingController();
  final _auth = AuthService();
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    // a referral code saved from an invite link, if any
    SharedPreferences.getInstance().then((p) {
      final ref = p.getString('referral_code');
      if (ref != null && mounted && _referral.text.isEmpty) _referral.text = ref;
    });
  }

  @override
  void dispose() {
    for (final c in [_username, _email, _password, _phone, _referral]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _signup() async {
    FocusScope.of(context).unfocus();
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _busy = true);
    await _auth.signUpClient(
      context: context,
      username: _username.text,
      email: _email.text,
      phone: normalizePhone(_phone.text)!,
      password: _password.text,
      father: _referral.text,
      onSignupComplete: (_) {},
    );
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: white,
      appBar: Navigator.of(context).canPop() ? legacyAppBar(context, '') : null,
      body: LegacyFormBody(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 10),
            child: Text('مرحبا بزبوننا الكريم نحن جد سعيدون بانضمامك الينا', style: legacyText(size: 18)),
          ),
          const SizedBox(height: 16),
          Form(
            key: _formKey,
            child: AutofillGroup(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                TextFormField(
                  controller: _username,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.username],
                  inputFormatters: [LengthLimitingTextInputFormatter(30)],
                  decoration: legacyPillDecoration(hint: 'اسم المستخدم', prefixIcon: const Icon(Icons.person)),
                  validator: (v) => (v ?? '').trim().length < 3 ? 'اسم المستخدم 3 أحرف على الأقل' : null,
                ),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.email],
                  style: const TextStyle(fontFamily: 'Ubuntu'),
                  decoration: legacyPillDecoration(hint: 'البريد الالكتروني', prefixIcon: const Icon(Icons.mail)),
                  validator: (v) => RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]{2,}$').hasMatch((v ?? '').trim())
                      ? null
                      : 'أدخل بريدًا إلكترونيًا صحيحًا',
                ),
                const SizedBox(height: 16),
                PasswordField(controller: _password, hint: 'كلمة السر', isNew: true, action: TextInputAction.next),
                const SizedBox(height: 12),
                PhoneField(controller: _phone),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _referral,
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: (_) => _signup(),
                  decoration: legacyPillDecoration(
                    hint: 'ضع رمز الدعوة هنا (اجباري)',
                    hintSize: 14,
                    radius: 10,
                    prefixIcon: const Icon(Icons.share),
                  ),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'أدخل رمز الدعوة' : null,
                ),
              ]),
            ),
          ),
          const SizedBox(height: 8),
          Wrap(alignment: WrapAlignment.center, crossAxisAlignment: WrapCrossAlignment.center, children: [
            Text('عند تسجيلك لدينا، أنت توافق على', style: legacyText(size: 13, color: gray)),
            TextButton(
              style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 4), minimumSize: const Size(0, 32)),
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TermsConditionsPage())),
              child: Text('سياساتنا وشروطنا', style: legacyText(size: 13, color: maincolor)),
            ),
          ]),
          const Spacer(),
          const SizedBox(height: 12),
          LegacyButton(label: 'التسجيل', busy: _busy, onPressed: _signup),
          const SizedBox(height: 6),
          Center(
            child: TextButton(
              onPressed: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const Login())),
              child: Text('ألديك حساب بالفعل؟', style: legacyText(size: 14, color: maincolor)),
            ),
          ),
        ],
      ),
    );
  }
}
