import 'package:flutter/material.dart';

/// Small building blocks for the restored (pre-7.0) profile / withdrawal look.
/// Colours come from `Colors/colors.dart` at the call sites.

const legacyFont = 'Beiruti';

/// Caps content width on tablets / landscape and centres it.
class ProfileMaxWidth extends StatelessWidget {
  final Widget child;
  final double maxWidth;
  const ProfileMaxWidth({super.key, required this.child, this.maxWidth = 640});

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(constraints: BoxConstraints(maxWidth: maxWidth), child: child),
      );
}

/// White card with the soft grey shadow the old profile used.
class LegacyShadowCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;
  final Color shadow;
  const LegacyShadowCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(10),
    this.radius = 5,
    this.shadow = const Color(0x40808080),
  });

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: padding,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(radius),
          boxShadow: [BoxShadow(color: shadow, blurRadius: 12, spreadRadius: 1, offset: const Offset(0, 3))],
        ),
        child: child,
      );
}

/// "label : value" line of the old info card. Wraps instead of overflowing.
class LegacyInfoRow extends StatelessWidget {
  final String label;
  final String value;
  final Color labelColor;
  final Color valueColor;
  final Widget? trailing;
  final TextDirection? valueDirection;
  const LegacyInfoRow({
    super.key,
    required this.label,
    required this.value,
    required this.labelColor,
    required this.valueColor,
    this.trailing,
    this.valueDirection,
  });

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(crossAxisAlignment: CrossAxisAlignment.center, children: [
          Expanded(
            child: Text.rich(
              TextSpan(children: [
                TextSpan(text: '$label : ', style: TextStyle(color: labelColor)),
                TextSpan(text: value, style: TextStyle(color: valueColor)),
              ]),
              style: const TextStyle(fontFamily: legacyFont, fontSize: 17, fontWeight: FontWeight.bold),
            ),
          ),
          if (trailing != null) ...[const SizedBox(width: 8), trailing!],
        ]),
      );
}

/// Circle avatar with the dark overlay + camera icon (old profile header).
class LegacyAvatar extends StatelessWidget {
  final double size;
  final ImageProvider image;
  final VoidCallback? onTap;
  const LegacyAvatar({super.key, required this.size, required this.image, this.onTap});

  @override
  Widget build(BuildContext context) => SizedBox.square(
        dimension: size,
        child: Stack(fit: StackFit.expand, children: [
          ClipOval(
            child: Image(
              image: image,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => Image.asset('assets/account.png', fit: BoxFit.cover),
            ),
          ),
          Material(
            color: Colors.black.withValues(alpha: 0.2),
            shape: const CircleBorder(),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: onTap,
              child: Icon(Icons.camera_alt, color: Colors.white, size: size * 0.22),
            ),
          ),
        ]),
      );
}

/// Badge image for a rank tier ('GOLD', 'gold', 'Gold' …), app icon otherwise.
String rankBadgeAsset(String tier) => switch (tier.toLowerCase()) {
      'bronze' => 'assets/bronze.png',
      'silver' => 'assets/silver.png',
      'gold' => 'assets/gold.png',
      _ => 'assets/app_icon.png',
    };

String legacyDate(DateTime? d) {
  if (d == null) return '—';
  final l = d.toLocal();
  return '${l.year}-${l.month.toString().padLeft(2, '0')}-${l.day.toString().padLeft(2, '0')}';
}
