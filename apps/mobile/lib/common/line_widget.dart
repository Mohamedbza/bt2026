
import 'package:flutter/material.dart';

import '../Colors/colors.dart';

class LineWidget extends StatelessWidget {
  const LineWidget({super.key});

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      size: const Size(120, 2), // Size of your canvas (width: 300, height: 2)
      painter: HorizontalLinePainter(), // Your custom painter
    );
  }
}

class HorizontalLinePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = maincolor
      ..strokeWidth = 1.8;

    const startPoint = Offset(0, 1); // Start point of the line (x: 0, y: 1)
    final endPoint = Offset(size.width, 1); // End point of the line (x: size.width, y: 1)

    canvas.drawLine(startPoint, endPoint, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) {
    return false;
  }
}
