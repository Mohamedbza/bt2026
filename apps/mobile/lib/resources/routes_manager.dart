import 'package:business_titans/Features/course/view/course.dart';
import 'package:business_titans/Features/home/view/home.dart';
import 'package:business_titans/Features/library/view/purshases.dart';
import 'package:business_titans/Features/onboarding/onboarding.dart';
import 'package:business_titans/Features/profile/view/profile.dart';
import 'package:business_titans/Features/notifications.dart';  
import 'package:flutter/material.dart';

// Auth and splash screens
import 'package:business_titans/Features/Auth/view/forgot_password.dart';
import 'package:business_titans/Features/Auth/view/login_page.dart';
import 'package:business_titans/Features/Auth/view/signup_page.dart';
import 'package:business_titans/Features/Auth/view/auth_choice_page.dart';
import 'package:business_titans/Features/splash/splash.dart';

// Main pages 
class Routes {
  static const String splashRoute = "/";
  static const String onBoardingRoute = "/onBoarding";
  static const String authChoiceRoute = "/authChoice";
  static const String loginRoute = "/login";
  static const String registerRoute = "/register";
  static const String forgotPasswordRoute = "/forgotPassword";
  static const String editPasswordRoute = "/editPassword";
  static const String mainRoute = "/main";
  static const String storeDetailsRoute = "/storeDetails";
  static const String myDocumentsRoute = "/myDocuments";
  static const String contactUsRoute = "/contactUs";
  static const String aboutUsRoute = "/aboutUs";
  static const String editProfileRoute = "/editProfile";
  static const String introductoryRoute = "/introductory";
  static const String notificationsRoute = "/notifications";
  static const String termsAndConditionsRoute = "/termsAndConditions";
  static const String propertyInfoRoute = "/propertyInfo";

  // New routes
  static const String libraryRoute = "/library";
  static const String exploreCoursesRoute = "/exploreCourses";
  static const String courseInfoRoute = "/courseInfo";
  static const String exploreProductsRoute = "/exploreProducts";
  static const String profileRoute = "/profile";  
  static const String withdrawalRequestRoute = "/withdrawalRequest";
}

class RouteGenerator {
  static Route<dynamic> getRoute(RouteSettings routeSettings) {
    switch (routeSettings.name) {
      case Routes.splashRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const Splash());
      case Routes.authChoiceRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const AuthChoicePage());
      case Routes.loginRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const Login());
      case Routes.registerRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const Register());
      case Routes.forgotPasswordRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const ForgotPassword());
      case Routes.mainRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const Home());

      // New routes
      case Routes.onBoardingRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const Onboarding());
      case Routes.libraryRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const Library());
      case Routes.exploreCoursesRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const ExploreCourses());
      case Routes.notificationsRoute:
        return MaterialPageRoute(settings: routeSettings, builder: (_) => const NotificationsPage());
      case Routes.profileRoute:
        return MaterialPageRoute(
            settings: routeSettings,
            builder: (_) => const ProfileScreen( 
                ));

      default:
        return unDefinedRoute();
    }
  }

  static Route<dynamic> unDefinedRoute() {
    return MaterialPageRoute(
      builder: (_) => Scaffold(
        appBar: AppBar(title: const Text('الصفحة غير موجودة')),
        body: const Center(child: Text('هذه الصفحة غير متوفرة.')),
      ),
    );
  }
}
