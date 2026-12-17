import 'dart:typed_data';
import 'package:business_titans/common/ui.dart';
import 'package:business_titans/services/api.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import 'package:business_titans/resources/color_manager.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:cached_network_image/cached_network_image.dart';


class ProfilePictureUploadDialog extends StatefulWidget {
  const ProfilePictureUploadDialog({super.key});

  @override
  State<ProfilePictureUploadDialog> createState() => _ProfilePictureUploadDialogState();
}

class _ProfilePictureUploadDialogState
    extends State<ProfilePictureUploadDialog> {
  Uint8List? _imageBytes;
  String? _imageName;
  String _uploadedImageUrl = '';
  bool _isUploading = false;

  Future<void> _pickImage() async {
    try {
      final image = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        imageQuality: 80,
        maxWidth: 900,
        maxHeight: 900,
      );
      if (image == null) return;
      final bytes = await image.readAsBytes();
      if (!mounted) return;
      setState(() {
        _imageBytes = bytes;
        _imageName = image.name;
        _uploadedImageUrl = '';
      });
    } catch (_) {
      if (mounted) showMessage(context, 'تعذر فتح الصورة، اختر صورة أخرى.', error: true);
    }
  }

  Future<void> _uploadImage(String clientId) async {
    if (_imageBytes == null || _isUploading) return;
    setState(() => _isUploading = true);
    try {
      final name = (_imageName ?? '').toLowerCase();
      final type = name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
      final imageUrl = await Api.upload(_imageBytes!, type, 'avatar');
      if (!mounted) return;
      await context.read<ClientProvider>().updateProfilePicture(imageUrl);
      if (!mounted) return;
      setState(() {
        _uploadedImageUrl = imageUrl;
      });
      showMessage(context, 'تم تحديث الصورة');
      Navigator.pop(context);
    } catch (e) {
      if (mounted) showMessage(context, ApiException.from(e).message, error: true);
    } finally {
      if (mounted) setState(() => _isUploading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final clientProvider = context.watch<ClientProvider>();
    final clientId = clientProvider.client.id;
    final current = _uploadedImageUrl.isNotEmpty ? _uploadedImageUrl : (clientProvider.client.profilePictureUrl ?? '');
    // 150 on phones, smaller on short screens / landscape.
    final size = (MediaQuery.sizeOf(context).height * 0.22).clamp(96.0, 150.0);
    Widget fallback() => Image.asset('assets/account.png', width: size, height: size, fit: BoxFit.cover);

    return Container(
      constraints: const BoxConstraints(maxWidth: 420),
      decoration: BoxDecoration(color: ColorManager.white, borderRadius: BorderRadius.circular(20)),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            Center(
              child: ClipOval(
                child: _imageBytes != null
                    ? Image.memory(_imageBytes!, width: size, height: size, fit: BoxFit.cover, errorBuilder: (_, __, ___) => fallback())
                    : current.startsWith('http')
                        ? CachedNetworkImage(
                            imageUrl: current,
                            width: size,
                            height: size,
                            fit: BoxFit.cover,
                            placeholder: (_, __) => fallback(),
                            errorWidget: (_, __, ___) => fallback(),
                          )
                        : fallback(),
              ),
            ),
            const SizedBox(height: 32),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(minimumSize: const Size.fromHeight(45)),
              onPressed: _isUploading ? null : _pickImage,
              icon: const Icon(Icons.image, size: 20, color: Colors.black),
              label: const Text(
                'اختر صورة',
                style: TextStyle(fontSize: 20, fontFamily: 'Beiruti', color: Colors.black, fontWeight: FontWeight.bold),
              ),
            ),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(minimumSize: const Size.fromHeight(45)),
              onPressed: (_imageBytes == null || _isUploading) ? null : () => _uploadImage(clientId),
              icon: _isUploading ? null : const Icon(Icons.cloud_upload),
              label: _isUploading
                  ? const SizedBox.square(
                      dimension: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, valueColor: AlwaysStoppedAnimation<Color>(Colors.white)),
                    )
                  : const Text('حفظ الصورة', style: TextStyle(fontSize: 20, fontFamily: 'Beiruti', fontWeight: FontWeight.bold)),
            ),
          ],
        ),
      ),
    );
  }
}
