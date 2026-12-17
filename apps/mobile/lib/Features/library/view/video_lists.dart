import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/library/view/video.dart';
import 'package:flutter/material.dart';
import 'package:business_titans/providers/client_purshases.dart';
import 'package:business_titans/services/api.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class VideoListScreen extends StatefulWidget {
  final String courseId;
  /// Legacy video-list URL; only used to keep the watched marks of the old app.
  final String folderUrl;
  final String courseTitle;
  const VideoListScreen({super.key, required this.courseId, this.folderUrl = '', required this.courseTitle});
  @override
  _VideoListScreenState createState() => _VideoListScreenState();
}

class _VideoListScreenState extends State<VideoListScreen> {
  List<dynamic> _videos = [];
  bool _isLoading = true;
  String _errorMessage = '';
  Set<String> _visitedVideos = {};

  @override
  void initState() {
    super.initState();
    _fetchVideos();
    _loadVisitedVideos();
  }

  Future<void> _fetchVideos() async {
    String? error;
    List<dynamic> files = const [];
    try {
      final videos = await context.read<CoursePurchaseProvider>().fetchVideos(widget.courseId);
      files = [for (final v in videos) {'name': v.name, 'url': v.url}];
      if (files.isEmpty) error = 'لا توجد فيديوهات في هذه الدورة بعد.';
    } catch (e) {
      error = ApiException.from(e).message;
    }
    if (!mounted) return;
    setState(() {
      _videos = files;
      _errorMessage = error ?? '';
      _isLoading = false;
    });
  }

  String get _visitedKey => 'visited_videos_${widget.folderUrl.isEmpty ? widget.courseId : widget.folderUrl.hashCode}';

  Future<void> _loadVisitedVideos() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getStringList(_visitedKey) ?? const <String>[];
    if (mounted) setState(() => _visitedVideos = saved.toSet());
  }

  void _markVideoAsVisited(String videoUrl) {
    setState(() => _visitedVideos.add(videoUrl));
    _saveVisitedVideos();
  }

  Future<void> _saveVisitedVideos() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(_visitedKey, _visitedVideos.toList());
  }

  bool _isVideoVisited(String videoUrl) {
    return _visitedVideos.contains(videoUrl);
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return Scaffold( backgroundColor: white,
        appBar: AppBar(
          elevation: 0,
          backgroundColor: Colors.white,centerTitle: true,
          title: Center(
            child: Text(
              widget.courseTitle,
              textAlign: TextAlign.center,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontFamily: "Beiruti",
                fontWeight: FontWeight.bold,
                fontSize: 22,
                color: Colors.black87,
              ),
            ),
          ),
        ),
        body: const Center(
          child: CircularProgressIndicator(
            valueColor: AlwaysStoppedAnimation<Color>(Colors.blue),
          ),
        ),
      );
    }

    if (_errorMessage.isNotEmpty) {
      return Scaffold( backgroundColor: white,
        appBar: AppBar(
          elevation: 0,centerTitle: true,
          backgroundColor: Colors.white,
          title: Center(
            child: Text(
              widget.courseTitle,
              textAlign: TextAlign.center,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontFamily: "Beiruti",
                fontWeight: FontWeight.bold,
                fontSize: 22,
                color: Colors.black87,
              ),
            ),
          ),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.error_outline,
                size: 48,
                color: Colors.red,
              ),
              const SizedBox(height: 16),
              Text(
                _errorMessage,
                style: const TextStyle(
                  fontFamily: 'Beiruti',
                  fontSize: 16,
                  color: Colors.red,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: () {
                  setState(() {
                    _isLoading = true;
                    _errorMessage = '';
                  });
                  _fetchVideos();
                },
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('إعادة المحاولة', style: TextStyle(fontFamily: 'Beiruti')),
              ),
            ],
          ),
          ),
        ),
      );
    }

    return Scaffold(
      backgroundColor: white,
      appBar: AppBar(
        elevation: 0,
        backgroundColor: Colors.white,
        centerTitle: true,
        title: Text(
          widget.courseTitle,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(
            fontFamily: "Beiruti",
            fontWeight: FontWeight.bold,
            fontSize: 22,
            color: Colors.black87,
          ),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Directionality(
          textDirection: TextDirection.rtl,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [ 
              Expanded(
                child: ListView.builder(
                  itemCount: _videos.length,
                  itemBuilder: (context, index) {
                    final video = _videos[index];
                    final filename = video['name'];
                    final videoUrl = video['url'];
                    final isVisited = _isVideoVisited(videoUrl);
            
                    return VideoListItem(
                      filename: filename,
                      videoUrl: videoUrl,
                      isVisited: isVisited,
                      onVideoPlayed: () => _markVideoAsVisited(videoUrl),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class VideoListItem extends StatefulWidget {
  final String filename;
  final String videoUrl;
  final bool isVisited;
  final VoidCallback onVideoPlayed;

  const VideoListItem({
    Key? key,
    required this.filename,
    required this.videoUrl,
    required this.isVisited,
    required this.onVideoPlayed,
  }) : super(key: key);

  @override
  State<VideoListItem> createState() => _VideoListItemState();
}

class _VideoListItemState extends State<VideoListItem> with SingleTickerProviderStateMixin {
  bool _isPressed = false;
  late AnimationController _animationController;
  late Animation<double> _scaleAnimation;

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 150),
      vsync: this,
    );
    _scaleAnimation = Tween<double>(
      begin: 1.0,
      end: 0.95,
    ).animate(CurvedAnimation(
      parent: _animationController,
      curve: Curves.easeInOut,
    ));
  }

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }

  void _onTapDown(TapDownDetails details) {
    setState(() {
      _isPressed = true;
    });
    _animationController.forward();
  }

  void _onTapUp(TapUpDetails details) {
    setState(() {
      _isPressed = false;
    });
    _animationController.reverse();
  }

  void _onTapCancel() {
    setState(() {
      _isPressed = false;
    });
    _animationController.reverse();
  }

  Color _getBackgroundColor() {
    if (_isPressed) {
      return widget.isVisited ? Colors.green.shade50 : Colors.blue.shade50;
    }
    return widget.isVisited ? Colors.green.shade50 : white;
  }

  Color _getBorderColor() {
    if (_isPressed) {
      return widget.isVisited ? Colors.green.shade200 : Colors.blue.shade200;
    }
    return widget.isVisited ? Colors.green.shade100 : Colors.transparent;
  }

  Color _getIconColor() {
    if (_isPressed) {
      return widget.isVisited ? Colors.green.shade700 : Colors.blue.shade700;
    }
    return widget.isVisited ? Colors.green.shade600 : Colors.blue;
  }

  Color _getIconBackgroundColor() {
    if (_isPressed) {
      return widget.isVisited ? Colors.green.withOpacity(0.3) : Colors.blue.withOpacity(0.2);
    }
    return widget.isVisited ? Colors.green.withOpacity(0.2) : Colors.blue.withOpacity(0.1);
  }

  Color _getTextColor() {
    if (_isPressed) {
      return widget.isVisited ? Colors.green.shade800 : Colors.blue.shade800;
    }
    return widget.isVisited ? Colors.green.shade700 : Colors.black87;
  }

  Color _getSubtitleColor() {
    if (_isPressed) {
      return widget.isVisited ? Colors.green.shade600 : Colors.blue.shade600;
    }
    return widget.isVisited ? Colors.green.shade600 : Colors.grey[600]!;
  }

  Color _getArrowColor() {
    if (_isPressed) {
      return widget.isVisited ? Colors.green.shade600 : Colors.blue.shade600;
    }
    return widget.isVisited ? Colors.green.shade500 : Colors.grey;
  }

  Color _getShadowColor() {
    if (_isPressed) {
      return widget.isVisited ? Colors.green.withOpacity(0.4) : Colors.blue.withOpacity(0.3);
    }
    return widget.isVisited ? Colors.green.withOpacity(0.2) : Colors.grey.withOpacity(0.2);
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _scaleAnimation,
      builder: (context, child) {
        return Transform.scale(
          scale: _scaleAnimation.value,
          child: GestureDetector(
            onTapDown: _onTapDown,
            onTapUp: _onTapUp,
            onTapCancel: _onTapCancel,
            onTap: () {
              widget.onVideoPlayed();
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => VideoPlayerScreen(videoUrl: widget.videoUrl),
                ),
              );
            },
            child: Container(
              margin: const EdgeInsets.only(bottom: 12),
              decoration: BoxDecoration(
                color: _getBackgroundColor(),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: _getBorderColor(),
                  width: widget.isVisited || _isPressed ? 2 : 0,
                ),
                boxShadow: [
                  BoxShadow(
                    color: _getShadowColor(),
                    blurRadius: _isPressed ? 15 : 10,
                    offset: const Offset(0, 0),
                  ),
                ],
              ),
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: _getIconBackgroundColor(),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Icon(
                        widget.isVisited ? Icons.check_circle_outline : Icons.play_circle_outline,
                        color: _getIconColor(),
                        size: 32,
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            widget.filename,
                            style: TextStyle(
                              fontFamily: "Beiruti",
                              fontWeight: FontWeight.bold,
                              fontSize: 16,
                              color: _getTextColor(),
                            ),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 4),
                          Text(
                            widget.isVisited ? 'تم المشاهدة' : 'اضغط للتشغيل',
                            style: TextStyle(
                              fontSize: 14,
                              fontFamily: 'Beiruti',
                              color: _getSubtitleColor(),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(
                      Icons.arrow_forward_ios,
                      size: 16,
                      color: _getArrowColor(),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}