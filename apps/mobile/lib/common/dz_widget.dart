import 'package:flutter/material.dart';
import 'line_widget.dart';



class DzWidget extends StatelessWidget {
  const DzWidget({super.key});

  @override
  Widget build(BuildContext context) {
    return  SizedBox(height: 65,
      child: Center(
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Column(
                children: [
                  Row(
                    children: [
                      Image.asset(
                        'assets/dzflag.png',
                        width: 80,
                        height: 40,
                      ),const Text(
                '+213',
                style: TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 14,
                  fontFamily: 'Ubuntu',
                ),
              ),
                    ],
                  ),const SizedBox(height: 5,),
                  Transform.translate( offset: const Offset(8, 0),
                    child: const LineWidget()),
                ],
              ),
            ],
          ),
        ),
    );
    
  }
}
