import 'package:business_titans/resources/color_manager.dart';
import 'package:business_titans/resources/routes_manager.dart';
import 'package:flutter/material.dart';
import 'package:google_nav_bar/google_nav_bar.dart';

/// Bottom navigation shared by the four main screens (the original pill-style
/// bar).
///
/// [selectedIndex] keeps the historic numbering used by the callers:
/// 0 profile, 1 library, 2 courses, 3 home.
///
/// Home is always the first route; any other tab sits directly on top of it,
/// so Back from a tab returns Home and tabs never pile up on the stack.
// Bumped on every tab tap. GNav keeps its own selected tab, so the bar on a
// screen left underneath (Home) would still show the tab that was tapped when
// you come back; a new key rebuilds it on the right tab.
int _navEpoch = 0;

Widget customBottomNavigationBar(BuildContext context, int selectedIndex) {
  // Depend on the route so this bar rebuilds when its screen is shown again.
  ModalRoute.of(context);
  // Listed start to end; in the app's RTL layout Home sits on the right, as before.
  const tabs = [
    (index: 3, route: Routes.mainRoute, icon: Icons.home_outlined, label: 'الرئيسية', short: 'الرئيسية'),
    (index: 2, route: Routes.exploreCoursesRoute, icon: Icons.school_outlined, label: 'الدورات', short: 'الدورات'),
    (index: 1, route: Routes.libraryRoute, icon: Icons.video_library_outlined, label: 'المكتبة', short: 'المكتبة'),
    (index: 0, route: Routes.profileRoute, icon: Icons.person_outline, label: 'الملف الشخصي', short: 'حسابي'),
  ];
  final current = tabs.indexWhere((t) => t.index == selectedIndex);

  void go(int i) {
    final tab = tabs[i];
    if (tab.index == selectedIndex) return;
    _navEpoch++;
    final nav = Navigator.of(context);
    if (tab.route == Routes.mainRoute) {
      nav.popUntil((r) => r.isFirst);
    } else {
      nav.pushNamedAndRemoveUntil(tab.route, (r) => r.isFirst);
    }
  }

  final active = ColorManager.selecteddotcarousel;

  return Container(
    decoration: BoxDecoration(
      color: Colors.white,
      boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.1), blurRadius: 20, offset: const Offset(0, -5))],
      borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
    ),
    child: SafeArea(
      top: false,
      child: MediaQuery.withClampedTextScaling(
        maxScaleFactor: 1.15,
        child: LayoutBuilder(builder: (context, c) {
          // Narrow phones: tighter pills and the short profile label, so the
          // selected tab's text never pushes the row past the screen.
          final narrow = c.maxWidth < 400;
          final pad = c.maxWidth < 340 ? 8.0 : (narrow ? 12.0 : 20.0);
          // heightFactor 1: shrink-wrap vertically (a plain Center fills the whole
          // bottomNavigationBar slot, i.e. the full screen height).
          return Center(
            heightFactor: 1,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: narrow ? 8 : 15, vertical: 8),
                child: GNav(
                  key: ValueKey(_navEpoch),
                  rippleColor: active.withValues(alpha: 0.3),
                  hoverColor: ColorManager.homebackground,
                  backgroundColor: Colors.transparent,
                  duration: const Duration(milliseconds: 400),
                  gap: narrow ? 6 : 12,
                  color: Colors.grey[600],
                  activeColor: active,
                  iconSize: narrow ? 24 : 26,
                  tabBackgroundColor: active.withValues(alpha: 0.15),
                  padding: EdgeInsets.symmetric(horizontal: pad, vertical: 12),
                  selectedIndex: current < 0 ? 0 : current,
                  onTabChange: go,
                  tabs: [
                    for (final t in tabs)
                      GButton(
                        icon: t.icon,
                        text: narrow ? t.short : t.label,
                        semanticLabel: t.label,
                        textStyle: TextStyle(
                          fontFamily: 'Beiruti',
                          color: t.index == selectedIndex ? active : Colors.grey[600],
                          fontWeight: FontWeight.w600,
                          fontSize: 12,
                        ),
                        iconActiveColor: active,
                        iconColor: Colors.grey[600],
                      ),
                  ],
                ),
              ),
            ),
          );
        }),
      ),
    ),
  );
}
