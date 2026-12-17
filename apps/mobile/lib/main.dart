import 'package:business_titans/providers/client_purshases.dart';
import 'package:business_titans/providers/product_provider.dart';
import 'package:business_titans/providers/cart_provider.dart';
import 'package:business_titans/resources/font_manager.dart';
import 'package:business_titans/resources/routes_manager.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/providers/course_provider.dart';
import 'package:business_titans/providers/notification_provider.dart';
import 'package:business_titans/resources/app_theme.dart';

/// Lets non-widget code (an expired session) send the member back to login.
final appNavigator = GlobalKey<NavigatorState>();

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  // The session is restored behind the splash screen (see Splash), so the
  // app opens immediately even on a slow network.
  final client = ClientProvider();
  client.onSignedOut = () => appNavigator.currentState?.pushNamedAndRemoveUntil(Routes.loginRoute, (_) => false);
  runApp(AppRoot(clientProvider: client));
}

class AppRoot extends StatelessWidget {
  final ClientProvider clientProvider;

  AppRoot({super.key, required this.clientProvider});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: clientProvider),
        ChangeNotifierProvider(create: (_) => CourseProvider()),
        ChangeNotifierProvider(create: (_) => CoursePurchaseProvider()),
        ChangeNotifierProvider(create: (_) => NotificationProvider()),
        ChangeNotifierProvider(
            create: (_) => ProductProvider()),
        ChangeNotifierProvider(
            create: (_) => CartProvider()),
      ],
      child: const AppContent(),
    );
  }
}

class AppContent extends StatelessWidget {
  const AppContent({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      navigatorKey: appNavigator,
      theme: AppTheme.light(),
      locale: const Locale('ar'),
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: FontScale.scaleBuilder(context, child),
      ),
      debugShowCheckedModeBanner: false,
      title: 'Business Titans',
      initialRoute: Routes.splashRoute,
      onGenerateRoute: RouteGenerator.getRoute,
      onUnknownRoute: (settings) => RouteGenerator.unDefinedRoute(),
    );
  }
}
