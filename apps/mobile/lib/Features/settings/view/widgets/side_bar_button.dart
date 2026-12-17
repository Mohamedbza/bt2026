import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:flutter/material.dart';

/// Grey full-width settings row from the original design: icon + label on the
/// start side, a left arrow on the end side. Grows with the text size.
class SidebarButton extends StatelessWidget {
  final String icon;
  final String label;
  final VoidCallback onPressed;

  const SidebarButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 2),
      child: Material(
        color: gray.withValues(alpha: 0.2),
        child: InkWell(
          onTap: onPressed,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              child: Row(children: [
                Image.asset(icon, width: 25, color: Colors.black),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: legacyText(color: Colors.black)),
                ),
                // not mirrored: always points left, like the original
                const Icon(Icons.keyboard_arrow_left_rounded, color: Colors.black),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}
