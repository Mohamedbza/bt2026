import 'package:business_titans/Features/Auth/view/forgot_password.dart';
import 'package:business_titans/Features/Auth/view/login_page.dart';
import 'package:business_titans/Features/settings/view/developer_info.dart';
import 'package:business_titans/Features/settings/view/help_support.dart';
import 'package:business_titans/Features/settings/view/modifyProfile.dart';
import 'package:business_titans/Features/settings/view/report_problem.dart';
import 'package:business_titans/Features/settings/view/terms_conditions.dart';
import 'package:business_titans/providers/cart_provider.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/providers/client_purshases.dart';
import 'package:business_titans/providers/notification_provider.dart';
import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/settings/view/widgets/side_bar_button.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  bool _loggingOut = false;

  void _open(Widget page) => Navigator.push(context, MaterialPageRoute(builder: (_) => page));

  Future<void> _logout() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: white,
        title: Text('تسجيل الخروج', style: legacyText(size: 20)),
        content: Text('هل أنت متأكد من أنك تريد تسجيل الخروج؟', style: legacyText(weight: FontWeight.normal)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text('إلغاء', style: legacyText(weight: FontWeight.normal, color: Colors.grey)),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: Text('تأكيد', style: legacyText(weight: FontWeight.normal, color: redpink)),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _loggingOut = true);
    // clear the session and every per-user cache
    final cart = context.read<CartProvider>();
    final notifications = context.read<NotificationProvider>();
    final purchases = context.read<CoursePurchaseProvider>();
    await context.read<ClientProvider>().logout();
    cart.clearCart();
    notifications.reset();
    purchases.reset();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const Login()), (_) => false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: white,
      appBar: legacyAppBar(context, 'الاعدادات'),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 640),
            child: ListView(padding: const EdgeInsets.only(bottom: 40), children: [
              const _MadeBy(),
              const _Header('الحساب'),
              SidebarButton(
                icon: 'assets/user-square.png',
                label: 'تعديل الملف الشخصي',
                onPressed: () => _open(const ModifyProfile()),
              ),
              SidebarButton(
                icon: 'assets/forgot.png',
                label: 'تغيير كلمة المرور',
                onPressed: () => _open(const ForgotPassword()),
              ),
              const _Header('المساعدة و الدعم'),
              SidebarButton(
                icon: 'assets/support.png',
                label: 'الدعم و المساعدة',
                onPressed: () => _open(const HelpSupportPage()),
              ),
              SidebarButton(
                icon: 'assets/terms.png',
                label: 'الشروط و الأحكام',
                onPressed: () => _open(const TermsConditionsPage()),
              ),
              const _Header('عن مطور التطبيق'),
              SidebarButton(
                icon: 'assets/dev.png',
                label: 'عن فريق التطوير',
                onPressed: () => _open(const DeveloperInfoPage()),
              ),
              const _Header('عمليات'),
              SidebarButton(
                icon: 'assets/flag.png',
                label: 'الإبلاغ عن مشكلة',
                onPressed: () => _open(const ReportProblemPage()),
              ),
              const SizedBox(height: 40),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: ElevatedButton(
                  onPressed: _loggingOut ? null : _logout,
                  style: ElevatedButton.styleFrom(
                    elevation: 0,
                    backgroundColor: redpink,
                    disabledBackgroundColor: redpink.withValues(alpha: 0.6),
                    minimumSize: const Size.fromHeight(55),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(5)),
                  ),
                  child: Row(mainAxisAlignment: MainAxisAlignment.start, children: [
                    _loggingOut
                        ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                        : const Icon(Icons.logout_rounded, color: Colors.white),
                    const SizedBox(width: 10),
                    Flexible(
                      child: Text('تسجيل الخروج',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: legacyText(weight: FontWeight.w300, color: Colors.white)),
                    ),
                  ]),
                ),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  final String text;
  const _Header(this.text);

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(20, 14, 20, 10),
        child: Text(text, style: legacyText(size: 18)),
      );
}

class _MadeBy extends StatelessWidget {
  const _MadeBy();

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: Text.rich(
            TextSpan(style: const TextStyle(fontFamily: 'Ubuntu', fontSize: 18), children: [
              const TextSpan(text: 'Made by ', style: TextStyle(color: Colors.black54)),
              const TextSpan(text: 'Innovate', style: TextStyle(color: Colors.black)),
              TextSpan(text: 'Core', style: TextStyle(color: maincolor)),
            ]),
            textAlign: TextAlign.center,
          ),
        ),
      );
}
