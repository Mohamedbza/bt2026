import 'package:flutter/material.dart';

/// Keeps the user's accessibility text size, only nudging it on very small or
/// large screens, and caps it so layouts do not break.
class FontScale {
  static double _screenFactor(double width) {
    if (width < 350) return 0.9;
    if (width >= 600) return 1.1;
    return 1.0;
  }

  static Widget scaleBuilder(BuildContext context, Widget? child) {
    final mq = MediaQuery.of(context);
    final user = mq.textScaler.scale(1);
    final factor = (user * _screenFactor(mq.size.width)).clamp(0.85, 1.4);
    return MediaQuery(
      data: mq.copyWith(textScaler: TextScaler.linear(factor)),
      child: child ?? const SizedBox.shrink(),
    );
  }
}
