import 'package:flutter/material.dart';

Route customisedRoute(Widget child) {
  return PageRouteBuilder(
    pageBuilder: (context, animation, secondaryAnimation) => child,
    transitionsBuilder: (context, animation, secondaryAnimation, child) {
      // Define the offsets for forward and backward transitions
      const beginForward = Offset(1.0, 0.0); // From the right for forward navigation
      const endForward = Offset.zero; // To the center
      const beginBackward = Offset(-1.0, 0.0); // From the left for backward navigation
      const endBackward = Offset.zero; // To the center

      // Create tweens for forward and backward transitions
      var tweenForward = Tween<Offset>(begin: beginForward, end: endForward)
          .chain(CurveTween(curve: Curves.easeInOut));
      var tweenBackward = Tween<Offset>(begin: beginBackward, end: endBackward)
          .chain(CurveTween(curve: Curves.easeInOut));

      // Determine the direction of the animation
      var tween = animation.status == AnimationStatus.reverse
          ? tweenForward
          : tweenBackward;

      // Create the slide animation
      var slideAnimation = animation.drive(tween);

      return SlideTransition(
        position: slideAnimation,
        child: child,
      );
    },
  );
}
