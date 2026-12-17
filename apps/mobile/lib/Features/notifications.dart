import 'package:business_titans/Features/home/model/notification.dart' as model;
import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/providers/notification_provider.dart';
import 'package:business_titans/services/api.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shimmer/shimmer.dart';

/// Full-screen notifications. Marks everything as read when closed.
class NotificationsPage extends StatefulWidget {
  const NotificationsPage({super.key});

  @override
  State<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends State<NotificationsPage> {
  late final NotificationProvider _provider;

  @override
  void initState() {
    super.initState();
    _provider = context.read<NotificationProvider>();
  }

  @override
  void dispose() {
    _provider.markAllSeen();
    super.dispose();
  }

  Future<void> _clearAll() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: white,
        title: Text('حذف كل الإشعارات؟', style: legacyText(size: 20)),
        content: Text('لا يمكن التراجع عن هذا.', style: legacyText(weight: FontWeight.normal)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text('إلغاء', style: legacyText(weight: FontWeight.normal, color: Colors.grey)),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: Text('حذف', style: legacyText(color: redpink)),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await _provider.deleteAllNotifications(context.read<ClientProvider>().client.id);
    } catch (e) {
      if (mounted) legacySnack(context, ApiException.from(e).message, error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasAny = context.watch<NotificationProvider>().notifications.isNotEmpty;
    return Scaffold(
      backgroundColor: white,
      appBar: legacyAppBar(context, 'الإشعارات', actions: [
        if (hasAny)
          IconButton(
            tooltip: 'حذف الكل',
            onPressed: _clearAll,
            icon: const Icon(Icons.delete_sweep_outlined, color: Colors.black),
          ),
      ]),
      body: const SafeArea(top: false, child: Notifications()),
    );
  }
}

/// The list itself; embeddable (used in the profile tabs too).
class Notifications extends StatefulWidget {
  const Notifications({super.key});

  @override
  State<Notifications> createState() => _NotificationsState();
}

class _NotificationsState extends State<Notifications> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _refresh());
  }

  Future<void> _refresh() async {
    if (!mounted) return;
    final id = context.read<ClientProvider>().client.id;
    await context.read<NotificationProvider>().fetchNotifications(id);
  }

  @override
  Widget build(BuildContext context) {
    final p = context.watch<NotificationProvider>();
    final items = p.notifications;

    if (p.isLoading && items.isEmpty) {
      return ListView.builder(
        physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.only(bottom: 16),
        itemCount: 5,
        itemBuilder: (_, __) => const _ShimmerTile(),
      );
    }

    if (items.isEmpty) {
      return RefreshIndicator(
        onRefresh: _refresh,
        child: ListView(padding: const EdgeInsets.all(32), children: [
          const SizedBox(height: 40),
          Icon(
            p.error != null ? Icons.cloud_off_rounded : Icons.notifications_none_rounded,
            size: 56,
            color: Colors.black26,
          ),
          const SizedBox(height: 12),
          Text(
            p.error != null ? 'تعذر تحميل الإشعارات' : 'لا يوجد اشعارات',
            textAlign: TextAlign.center,
            style: legacyText(size: 18, color: Colors.black54),
          ),
          if (p.error != null) ...[
            const SizedBox(height: 4),
            Text(p.error!, textAlign: TextAlign.center, style: legacyText(size: 14, weight: FontWeight.normal, color: Colors.black45)),
            const SizedBox(height: 16),
            Center(
              child: TextButton(
                onPressed: _refresh,
                child: Text('إعادة المحاولة', style: legacyText(color: maincolor)),
              ),
            ),
          ],
        ]),
      );
    }

    return RefreshIndicator(
      onRefresh: _refresh,
      child: ListView.builder(
        padding: const EdgeInsets.only(bottom: 16),
        itemCount: items.length,
        itemBuilder: (_, i) => _Tile(n: items[i], unread: p.isUnread(items[i])),
      ),
    );
  }
}

/// White rounded card with a soft grey shadow, as in the original list.
class _CardShell extends StatelessWidget {
  final Widget child;
  const _CardShell({required this.child});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 11),
        child: Container(
          margin: const EdgeInsets.symmetric(horizontal: 8),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(15),
            color: Colors.white,
            boxShadow: [
              BoxShadow(color: Colors.grey.withValues(alpha: 0.2), offset: const Offset(0, 2), blurRadius: 8, spreadRadius: 1),
            ],
          ),
          child: Padding(padding: const EdgeInsets.all(16), child: child),
        ),
      );
}

class _ShimmerTile extends StatelessWidget {
  const _ShimmerTile();

  @override
  Widget build(BuildContext context) => _CardShell(
        child: Shimmer.fromColors(
          baseColor: Colors.grey[300]!,
          highlightColor: Colors.grey[100]!,
          child: Row(children: [
            const CircleAvatar(backgroundColor: Colors.white, radius: 25),
            const SizedBox(width: 16),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Container(width: double.infinity, height: 16, color: Colors.white),
                const SizedBox(height: 8),
                Container(width: double.infinity, height: 14, color: Colors.white),
                const SizedBox(height: 12),
                Container(
                  width: 100,
                  height: 24,
                  decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
                ),
              ]),
            ),
          ]),
        ),
      );
}

class _Tile extends StatelessWidget {
  final model.Notification n;
  final bool unread;
  const _Tile({required this.n, required this.unread});

  @override
  Widget build(BuildContext context) {
    return _CardShell(
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Stack(clipBehavior: Clip.none, children: [
          CircleAvatar(
            backgroundColor: Colors.blue.withValues(alpha: 0.1),
            radius: 25,
            child: const Icon(Icons.notifications_none_rounded, size: 25, color: Colors.blue),
          ),
          if (unread)
            PositionedDirectional(
              top: 0,
              end: 0,
              child: Container(
                width: 12,
                height: 12,
                decoration: BoxDecoration(color: redpink, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)),
              ),
            ),
        ]),
        const SizedBox(width: 16),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(
              n.title.isEmpty ? 'إشعار' : n.title,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: legacyText(size: 16),
            ),
            if (n.message.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(n.message, style: legacyText(size: 14, weight: FontWeight.normal, color: Colors.black54, height: 1.4)),
            ],
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(color: greenN.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(20)),
              child: Text(_ago(n.createdAt), style: legacyText(size: 12, color: greenN)),
            ),
          ]),
        ),
      ]),
    );
  }
}

String _ago(DateTime t) {
  final d = DateTime.now().difference(t.toLocal());
  if (d.inMinutes < 1) return 'الآن';
  if (d.inMinutes < 60) return 'منذ ${d.inMinutes} دقيقة';
  if (d.inHours < 24) return 'منذ ${d.inHours} ساعة';
  if (d.inDays < 7) return 'منذ ${d.inDays} يوم';
  final l = t.toLocal();
  return '${l.year}/${l.month.toString().padLeft(2, '0')}/${l.day.toString().padLeft(2, '0')}';
}
