import 'dart:async';

import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/resources/app_theme.dart';
import 'package:business_titans/resources/routes_manager.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class Splash extends StatefulWidget {
  const Splash({super.key});

  @override
  State<Splash> createState() => _SplashState();
}

class _SplashState extends State<Splash> {
  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    final provider = context.read<ClientProvider>();
    // Restore the session, but never wait more than a few seconds:
    // with no network the cached profile is used.
    await Future.wait([
      provider
          .initialize()
          .timeout(const Duration(seconds: 8), onTimeout: () {}),
      Future.delayed(const Duration(milliseconds: 1200)),
    ]);
    if (!mounted) return;

    final prefs = await SharedPreferences.getInstance();
    final onboardingCompleted = prefs.getBool('onboardingCompleted') ?? false;
    if (!mounted) return;

    final next = provider.isSignedIn
        ? Routes.mainRoute
        : onboardingCompleted
            ? Routes.authChoiceRoute
            : Routes.onBoardingRoute;
    Navigator.of(context).pushReplacementNamed(next);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: SizedBox(
          width: double.infinity,
          child: Column(
            children: [
              const Spacer(flex: 3),
              Image.asset('assets/app_icon.png', width: 132, height: 132),
              const SizedBox(height: 18),
              const Text(
                'بيزنس تايتنس',
                style: TextStyle(
                    fontSize: 26,
                    fontWeight: FontWeight.w800,
                    color: Brand.navyDeep),
              ),
              const SizedBox(height: 4),
              const Text('تعلّم، اشترِ، واربح مع شبكتك',
                  style: TextStyle(fontSize: 15, color: Brand.ink2)),
              const Spacer(flex: 2),
              const SizedBox(
                width: 28,
                height: 28,
                child: CircularProgressIndicator(
                    strokeWidth: 3, color: Brand.navy),
              ),
              const SizedBox(height: 48),
            ],
          ),
        ),
      ),
    );
  }
}
