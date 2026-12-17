import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/Auth/view/login_page.dart';
import 'package:business_titans/Features/Auth/view/signup_page.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:flutter/material.dart';

class AuthChoicePage extends StatelessWidget {
  const AuthChoicePage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: white,
      body: LegacyFormBody(
        children: [
          const SizedBox(height: 40),
          Center(child: Image.asset('assets/app_icon.png', width: 120, height: 120)),
          const SizedBox(height: 30),
          Text('مرحبا بك في منصة بيزنس تايتنس', textAlign: TextAlign.center, style: legacyText(size: 24)),
          const SizedBox(height: 15),
          Text('اختر الطريقة التي تريد بها المتابعة',
              textAlign: TextAlign.center, style: legacyText(weight: FontWeight.w500, color: gray)),
          const Spacer(),
          const SizedBox(height: 32),
          LegacyButton(
            label: 'إنشاء حساب جديد',
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const Register())),
          ),
          const SizedBox(height: 20),
          LegacyButton(
            label: 'تسجيل الدخول',
            outlined: true,
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const Login())),
          ),
          const SizedBox(height: 48),
          Text('استمتع بتجربة التسويق عبر الإنترنت',
              textAlign: TextAlign.center, style: legacyText(size: 14, weight: FontWeight.w500, color: gray)),
          const SizedBox(height: 10),
        ],
      ),
    );
  }
}
