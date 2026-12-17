import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/Auth/model/client.dart';
import 'package:business_titans/common/legacy_ui/profile_widgets.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/services/api.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:shimmer/shimmer.dart';

const _title = TextStyle(color: Colors.black54, fontWeight: FontWeight.bold, fontFamily: legacyFont, fontSize: 20);
const _muted = TextStyle(color: Colors.black54, fontFamily: legacyFont, fontSize: 16, fontWeight: FontWeight.bold);

/// Referral code bar: green and copyable once the member has an active subscription.
class PersonalId extends StatelessWidget {
  final Client client;
  const PersonalId({super.key, required this.client});

  @override
  Widget build(BuildContext context) => client.isActive ? ActivatedClient(client: client) : DeactivatedClient(client: client);
}

class ActivatedClient extends StatelessWidget {
  final Client client;
  const ActivatedClient({super.key, required this.client});

  @override
  Widget build(BuildContext context) => Material(
        color: greenN,
        borderRadius: BorderRadius.circular(5),
        child: InkWell(
          borderRadius: BorderRadius.circular(5),
          onTap: () {
            Clipboard.setData(ClipboardData(text: client.id));
            ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
              content: Text(
                'تم نسخ رمز الإحالة الخاص بك',
                style: TextStyle(fontSize: 18, fontFamily: legacyFont, color: Colors.white, fontWeight: FontWeight.bold),
              ),
            ));
          },
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 60),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              child: Row(children: [
                const Icon(Icons.copy, color: Colors.white),
                const SizedBox(width: 10),
                Expanded(
                  child: Text.rich(
                    TextSpan(children: [
                      const TextSpan(text: 'رمز الإحالة الخاص بك : '),
                      TextSpan(text: client.id, style: const TextStyle(fontFamily: 'Ubuntu', letterSpacing: 0.5)),
                    ]),
                    style: const TextStyle(fontSize: 16, fontFamily: legacyFont, color: Colors.white, fontWeight: FontWeight.bold),
                  ),
                ),
              ]),
            ),
          ),
        ),
      );
}

class DeactivatedClient extends StatelessWidget {
  final Client client;
  const DeactivatedClient({super.key, required this.client});

  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(minHeight: 60),
        alignment: Alignment.center,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(color: redpink, borderRadius: BorderRadius.circular(5)),
        child: const Text(
          'يرجى شراء اشتراك للحصول على رمز الإحالة الخاص بك',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 14, fontFamily: legacyFont, color: Colors.white, fontWeight: FontWeight.bold),
        ),
      );
}

/// Direct members of [nodeId] (the signed-in member when null), loaded page by
/// page from the server. The root view is the old horizontal tree; a member's
/// own members open in a bottom sheet as a list.
class ClientChildren extends StatefulWidget {
  final String? nodeId;
  const ClientChildren({super.key, this.nodeId});

  @override
  State<ClientChildren> createState() => _ClientChildrenState();
}

class _ClientChildrenState extends State<ClientChildren> {
  final List<NetworkNode> _items = [];
  int _total = 0;
  int _page = 0;
  bool _loading = false;
  String? _error;

  bool get _isRoot => widget.nodeId == null;

  @override
  void initState() {
    super.initState();
    _more();
  }

  Future<void> _more() async {
    if (_loading) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await context.read<ClientProvider>().fetchNetwork(nodeId: widget.nodeId, page: _page + 1);
      if (!mounted) return;
      setState(() {
        _items.addAll(page.items);
        _total = page.total;
        _page = page.page;
      });
    } catch (e) {
      if (mounted) setState(() => _error = ApiException.from(e).message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final body = _body(context);
    if (!_isRoot) return body;

    final client = context.watch<ClientProvider>().client;
    return Padding(
      padding: const EdgeInsets.all(7),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const Text('شبكتك التسويقية المباشرة :', style: _title),
        const SizedBox(height: 20),
        Center(
          child: CircleAvatar(
            radius: 35,
            backgroundColor: Colors.white,
            backgroundImage: AssetImage(rankBadgeAsset(client.rankTier)),
          ),
        ),
        const SizedBox(height: 10),
        Text(
          client.username,
          textAlign: TextAlign.center,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(color: Colors.black87, fontFamily: 'Ubuntu', fontSize: 14, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 20),
        body,
      ]),
    );
  }

  Widget _body(BuildContext context) {
    if (_items.isEmpty) {
      if (_loading || _page == 0 && _error == null) return _isRoot ? const _TreeSkeleton() : const _ListSkeleton();
      if (_error != null) {
        return Column(children: [
          Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: Colors.red, fontFamily: legacyFont, fontSize: 14)),
          TextButton(onPressed: _more, child: const Text('إعادة المحاولة')),
        ]);
      }
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Text(
          _isRoot ? 'لا يوجد أعضاء تم تسجيلهم من طرفك' : 'لا يوجد أعضاء تحت هذا العضو',
          textAlign: TextAlign.center,
          style: _muted,
        ),
      );
    }

    final more = _items.length < _total;
    if (!_isRoot) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        for (final n in _items) _MemberListTile(node: n),
        if (more)
          Center(
            child: _loading
                ? const Padding(padding: EdgeInsets.all(8), child: CircularProgressIndicator())
                : TextButton(onPressed: _more, child: Text('عرض المزيد (${_total - _items.length})')),
          ),
      ]);
    }

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        for (final n in _items) _MemberNode(node: n),
        if (more)
          Padding(
            padding: const EdgeInsets.only(top: 20, left: 8, right: 8),
            child: _loading
                ? const SizedBox.square(dimension: 40, child: CircularProgressIndicator())
                : TextButton(
                    onPressed: _more,
                    child: Text('عرض المزيد\n(${_total - _items.length})',
                        textAlign: TextAlign.center, style: const TextStyle(color: Colors.blue, fontFamily: legacyFont)),
                  ),
          ),
      ]),
    );
  }
}

void _openMembers(BuildContext context, NetworkNode node) => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.5,
        maxChildSize: 0.92,
        builder: (_, controller) => ListView(controller: controller, padding: const EdgeInsets.all(16), children: [
          Text('أعضاء ${node.username}', maxLines: 1, overflow: TextOverflow.ellipsis, style: _title),
          const SizedBox(height: 10),
          ClientChildren(nodeId: node.id),
        ]),
      ),
    );

/// One branch of the old tree: connector line, avatar, name, and a box with
/// the member's own count (tap to see them).
class _MemberNode extends StatelessWidget {
  final NetworkNode node;
  const _MemberNode({required this.node});

  @override
  Widget build(BuildContext context) => SizedBox(
        width: 130,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 6),
          child: Column(children: [
            Container(width: 2, height: 20, color: Colors.grey[300]),
            const CircleAvatar(radius: 20, backgroundImage: AssetImage('assets/users.jpg')),
            const SizedBox(height: 4),
            Text(
              node.username,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.black87, fontFamily: 'Ubuntu', fontSize: 13, fontWeight: FontWeight.bold),
            ),
            Text(
              '${rankLabel(node.rankCode)} · ${node.isActive ? 'مفعل' : 'غير مفعل'}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontFamily: legacyFont, fontSize: 12, color: node.isActive ? greenN : Colors.black45),
            ),
            if (node.directCount > 0) ...[
              Container(width: 2, height: 10, color: Colors.grey[300]),
              InkWell(
                borderRadius: BorderRadius.circular(10),
                onTap: () => _openMembers(context, node),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(border: Border.all(color: Colors.grey[300]!), borderRadius: BorderRadius.circular(10)),
                  child: Row(children: [
                    const CircleAvatar(radius: 12, backgroundImage: AssetImage('assets/children.png')),
                    const SizedBox(width: 5),
                    Expanded(
                      child: Text('${node.directCount} عضو', maxLines: 1, overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontFamily: legacyFont, fontSize: 13, color: Colors.black87)),
                    ),
                    const Icon(Icons.chevron_left_rounded, size: 18, color: Colors.blue),
                  ]),
                ),
              ),
            ],
          ]),
        ),
      );
}

class _MemberListTile extends StatelessWidget {
  final NetworkNode node;
  const _MemberListTile({required this.node});

  @override
  Widget build(BuildContext context) => ListTile(
        contentPadding: EdgeInsets.zero,
        leading: const CircleAvatar(backgroundImage: AssetImage('assets/children.png')),
        title: Text(node.username, maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text(
          '${rankLabel(node.rankCode)} · ${node.isActive ? 'مفعل' : 'غير مفعل'} · ${node.directCount} عضو',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(color: node.isActive ? greenN : Colors.black45),
        ),
        trailing: node.directCount > 0 ? const Icon(Icons.chevron_left_rounded) : null,
        onTap: node.directCount > 0 ? () => _openMembers(context, node) : null,
      );
}

class _TreeSkeleton extends StatelessWidget {
  const _TreeSkeleton();

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        physics: const NeverScrollableScrollPhysics(),
        child: Shimmer.fromColors(
          baseColor: Colors.grey[300]!,
          highlightColor: Colors.grey[100]!,
          child: Row(children: [
            for (var i = 0; i < 3; i++)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 15),
                child: Column(children: [
                  Container(width: 2, height: 20, color: Colors.grey[300]),
                  const CircleAvatar(radius: 20),
                  Container(width: 60, height: 15, color: Colors.grey[300], margin: const EdgeInsets.only(top: 8)),
                  Container(
                    width: 110,
                    height: 36,
                    margin: const EdgeInsets.only(top: 12),
                    decoration: BoxDecoration(color: Colors.grey[300], borderRadius: BorderRadius.circular(10)),
                  ),
                ]),
              ),
          ]),
        ),
      );
}

class _ListSkeleton extends StatelessWidget {
  const _ListSkeleton();

  @override
  Widget build(BuildContext context) => const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()));
}

/// Network totals from the server, in the old "members you registered" card.
class ClientChildrenInfos extends StatelessWidget {
  const ClientChildrenInfos({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<ClientProvider>().networkStats;
    Widget row(String label, String value, Color color) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Row(children: [
            Expanded(
              child: Text(label, style: const TextStyle(color: Colors.black87, fontFamily: legacyFont, fontSize: 16, fontWeight: FontWeight.bold)),
            ),
            const SizedBox(width: 8),
            Text(value, style: TextStyle(color: color, fontFamily: legacyFont, fontSize: 16, fontWeight: FontWeight.bold)),
          ]),
        );
    return Padding(
      padding: const EdgeInsets.all(7),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const Text('الأعضاء الذين تم تسجيلهم من طرفك', style: _title),
        const SizedBox(height: 10),
        row('أعضاء مباشرون', '${s.direct}', Colors.blue),
        const Divider(height: 1),
        row('كل أعضاء الشبكة', '${s.total}', Colors.blue),
        const Divider(height: 1),
        row('أعضاء مفعلون', '${s.active}', greenN),
        const Divider(height: 1),
        row('عمق الشبكة', '${s.depth} مستوى', Colors.black54),
      ]),
    );
  }
}
