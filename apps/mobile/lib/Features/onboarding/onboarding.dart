import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/Auth/view/auth_choice_page.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The original intro slider look (white pages, big illustration, bold title,
/// dots with back / next arrows and a check on the last page), rebuilt on a
/// PageView so it fits small screens and large text.
class Onboarding extends StatefulWidget {
  const Onboarding({super.key});

  @override
  State<Onboarding> createState() => _OnboardingState();
}

class _OnboardingState extends State<Onboarding> {
  static const _pages = [
    (art: 'assets/22.svg', title: 'مرحبا بك في متجر بيزنس تايتنس!', text: 'نحن سعيدون أنك ستنضم إلى منصتنا وتبدأ رحلة التسويق عبر الإنترنت.'),
    (art: 'assets/11.svg', title: 'استكشف الدورات التدريبية', text: 'احصل على وصول إلى مجموعة واسعة من الدورات لتحسين مهاراتك.'),
    (art: 'assets/33.svg', title: 'بيع المنتجات', text: 'قم ببيع مجموعة متنوعة من المنتجات واستفد من العوائد.'),
    (art: 'assets/44.svg', title: 'انضم إلى برنامج الأفلييت', text: 'ابدأ كأفلييت وحقق أرباح من خلال الترويج لمنتجاتنا.'),
  ];

  final _controller = PageController();
  int _index = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _finish() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('onboardingCompleted', true);
    if (!mounted) return;
    Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const AuthChoicePage()));
  }

  void _go(int delta) {
    if (delta > 0 && _index == _pages.length - 1) {
      _finish();
      return;
    }
    _controller.animateToPage(_index + delta, duration: const Duration(milliseconds: 320), curve: Curves.easeOutCubic);
  }

  @override
  Widget build(BuildContext context) {
    final last = _index == _pages.length - 1;
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 600),
            child: Column(children: [
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: Padding(
                  padding: const EdgeInsets.all(4),
                  child: Visibility(
                    visible: !last,
                    maintainSize: true,
                    maintainAnimation: true,
                    maintainState: true,
                    child: TextButton(
                      onPressed: last ? null : _finish,
                      child: Text('تخطي', style: legacyText(size: 15, color: gray)),
                    ),
                  ),
                ),
              ),
              Expanded(
                child: PageView.builder(
                  controller: _controller,
                  itemCount: _pages.length,
                  onPageChanged: (i) => setState(() => _index = i),
                  itemBuilder: (_, i) {
                    final p = _pages[i];
                    return Column(children: [
                      Expanded(
                        flex: 3,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 24),
                          child: Center(child: SvgPicture.asset(p.art, fit: BoxFit.contain)),
                        ),
                      ),
                      Expanded(
                        flex: 2,
                        child: SingleChildScrollView(
                          padding: const EdgeInsets.fromLTRB(15, 20, 15, 8),
                          child: Column(children: [
                            Text(p.title, textAlign: TextAlign.center, style: legacyText(size: 22)),
                            const SizedBox(height: 12),
                            Text(p.text,
                                textAlign: TextAlign.center,
                                style: legacyText(size: 16, weight: FontWeight.w500, height: 1.5)),
                          ]),
                        ),
                      ),
                    ]);
                  },
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 4, 8, 12),
                child: Row(children: [
                  Visibility(
                    visible: _index > 0,
                    maintainSize: true,
                    maintainAnimation: true,
                    maintainState: true,
                    child: IconButton(
                      tooltip: 'السابق',
                      onPressed: _index > 0 ? () => _go(-1) : null,
                      icon: const Icon(Icons.arrow_back),
                    ),
                  ),
                  Expanded(
                    child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                      for (var i = 0; i < _pages.length; i++)
                        Container(
                          margin: const EdgeInsets.symmetric(horizontal: 4),
                          width: 10,
                          height: 10,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: i == _index ? maincolor : Colors.grey.shade300,
                          ),
                        ),
                    ]),
                  ),
                  IconButton(
                    tooltip: last ? 'إنهاء' : 'التالي',
                    onPressed: () => _go(1),
                    icon: Icon(last ? Icons.done : Icons.arrow_forward),
                  ),
                ]),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}
