import 'dart:convert';

import 'package:business_titans/Features/Auth/model/client.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/resources/routes_manager.dart';
import 'package:business_titans/services/api.dart';
import 'package:business_titans/utilities/utils.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class AuthService {
  static const _userDataKey = 'bt.me';

  /// Caches the profile for offline start-up (no secrets in it).
  static Future<void> persistUserData(Client client) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_userDataKey, jsonEncode(client.toJson()));
  }

  static Future<Client?> getUserData() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('user-data'); // profile cached by the old app
    final data = prefs.getString(_userDataKey);
    if (data == null) return null;
    try {
      return Client.fromJson(jsonDecode(data));
    } catch (_) {
      await prefs.remove(_userDataKey);
      return null;
    }
  }

  /// Revokes the session on the server (best effort) and forgets it locally.
  static Future<void> clearAll() async {
    final rt = Api.refreshToken;
    if (rt != null) {
      try {
        await Api.post('/auth/logout', {'refreshToken': rt});
      } catch (_) {}
    }
    await Api.clearSession();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_userDataKey);
  }

  /// Creates the account; the server signs the new member in directly.
  Future<void> signUpClient({
    required BuildContext context,
    required String username,
    required String email,
    required String phone,
    required String password,
    required String father,
    required Function(bool) onSignupComplete,
  }) async {
    try {
      final data = await Api.post('/auth/register', {
        'username': username.trim(),
        if (email.trim().isNotEmpty) 'email': email.trim().toLowerCase(),
        'phone': phone.trim(),
        'password': password,
        'sponsorCode': father.trim(),
      });
      if (!context.mounted) return;
      await _startSession(context, data);
      onSignupComplete(true);
    } catch (e) {
      if (context.mounted) showSnackBar(context, ApiException.from(e).message);
      onSignupComplete(false);
    }
  }

  Future<bool> signInClient({
    required BuildContext context,
    required String phone,
    required String password,
  }) async {
    try {
      final data = await Api.post('/auth/login', {'phone': phone.trim(), 'password': password});
      if (!context.mounted) return false;
      return await _startSession(context, data);
    } catch (e) {
      if (context.mounted) showSnackBar(context, ApiException.from(e).message);
      return false;
    }
  }

  Future<bool> _startSession(BuildContext context, dynamic data) async {
    if (data is! Map || data['accessToken'] is! String || data['refreshToken'] is! String) {
      showSnackBar(context, 'تعذر تسجيل الدخول، حاول مجددًا.');
      return false;
    }
    await Api.saveSession(data['accessToken'], data['refreshToken']);
    if (!context.mounted) return false;
    final provider = Provider.of<ClientProvider>(context, listen: false);
    await provider.signedIn(data['user'] is Map ? Map<String, dynamic>.from(data['user']) : const {});
    if (!context.mounted) return false;
    Navigator.pushNamedAndRemoveUntil(context, Routes.mainRoute, (route) => false);
    return true;
  }

  /// Sends a 6-digit code to the account's email. [identifier] = email or phone.
  static Future<void> forgotPassword(String identifier) =>
      Api.post('/auth/password/forgot', {'identifier': identifier.trim()});

  static Future<void> resetPassword({required String identifier, required String code, required String newPassword}) =>
      Api.post('/auth/password/reset', {'identifier': identifier.trim(), 'code': code, 'newPassword': newPassword});

  /// Other devices are signed out; this one continues with the new session the server returns.
  static Future<void> changePassword({required String current, required String next}) async {
    final r = await Api.post('/auth/password/change', {'currentPassword': current, 'newPassword': next});
    if (r is Map && r['accessToken'] is String && r['refreshToken'] is String) {
      await Api.saveSession(r['accessToken'] as String, r['refreshToken'] as String);
    }
  }

  /// Saves profile changes and returns the updated profile. Phone numbers
  /// identify the account and can only be changed by the support team.
  /// Changing the email needs [currentPassword] (password resets are sent to that address).
  static Future<Client> updateProfile({String? username, String? email, String? shippingAddress, String? avatarUrl, String? currentPassword}) async {
    final body = <String, dynamic>{
      if (username != null && username.trim().isNotEmpty) 'username': username.trim(),
      if (email != null) 'email': email.trim().isEmpty ? null : email.trim().toLowerCase(),
      if (shippingAddress != null) 'shippingAddress': shippingAddress.trim().isEmpty ? null : shippingAddress.trim(),
      if (avatarUrl != null) 'avatarUrl': avatarUrl,
      if (currentPassword != null) 'currentPassword': currentPassword,
    };
    if (body.isEmpty) throw ApiException('لم تغيّر أي معلومة.');
    final data = await Api.patch('/me', body);
    final updated = Client.fromJson(Map<String, dynamic>.from(data as Map));
    await persistUserData(updated);
    return updated;
  }
}
