import 'package:flutter/material.dart';
import 'package:business_titans/Colors/colors.dart';
import 'package:url_launcher/url_launcher.dart';

class ReportProblemPage extends StatefulWidget {
  const ReportProblemPage({super.key});

  @override
  State<ReportProblemPage> createState() => _ReportProblemPageState();
}

class _ReportProblemPageState extends State<ReportProblemPage> {
  final _formKey = GlobalKey<FormState>();
  final _titleController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _emailController = TextEditingController();
  String _selectedCategory = 'مشكلة تقنية';
  bool _isSubmitting = false;

  final List<String> _categories = [
    'مشكلة تقنية',
    'مشكلة في الدفع',
    'مشكلة في المحتوى',
    'مشكلة في الحساب',
    'اقتراح تحسين',
    'أخرى'
  ];

  @override
  void dispose() {
    _titleController.dispose();
    _descriptionController.dispose();
    _emailController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: white,
      appBar: AppBar(
        backgroundColor: white,
        automaticallyImplyLeading: false,
        centerTitle: true,
        actions: [
          IconButton(
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.arrow_forward_ios_rounded, color: Colors.black),
          ),
        ],
        title: const Text(
          'الإبلاغ عن مشكلة',
          style: TextStyle(
            color: Colors.black,
            fontFamily: 'Beiruti',
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
        elevation: 0,
      ),
      body: Directionality(
        textDirection: TextDirection.rtl,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20.0),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildHeader(),
                const SizedBox(height: 30),
                _buildCategorySection(),
                const SizedBox(height: 20),
                _buildTitleField(),
                const SizedBox(height: 20),
                _buildDescriptionField(),
                const SizedBox(height: 20),
                _buildEmailField(),
                const SizedBox(height: 30),
                _buildSubmitButton(),
                const SizedBox(height: 20),
                _buildContactInfo(),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: maincolor.withOpacity(0.1),
          borderRadius: BorderRadius.circular(15),
        ),
        child: Column(
          children: [
            Icon(
              Icons.bug_report,
              size: 50,
              color: maincolor,
            ),
            const SizedBox(height: 15),
            const Text(
              'ساعدنا في تحسين التطبيق',
              style: TextStyle(
                fontSize: 20,
                fontFamily: 'Beiruti',
                fontWeight: FontWeight.bold,
                color: Colors.black87,
              ),
            ),
            const SizedBox(height: 10),
            const Text(
              'أخبرنا عن المشكلة التي تواجهها وسنقوم بحلها في أقرب وقت ممكن',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 14,
                fontFamily: 'Beiruti',
                color: Colors.black54,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCategorySection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'نوع المشكلة',
          style: TextStyle(
            fontSize: 16,
            fontFamily: 'Beiruti',
            fontWeight: FontWeight.bold,
            color: Colors.black87,
          ),
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 15),
          decoration: BoxDecoration(
            border: Border.all(color: Colors.grey[300]!),
            borderRadius: BorderRadius.circular(10),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: _selectedCategory,
              isExpanded: true,
              icon: const Icon(Icons.arrow_drop_down),
              style: const TextStyle(
                fontSize: 14,
                fontFamily: 'Beiruti',
                color: Colors.black87,
              ),
              items: _categories.map((String category) {
                return DropdownMenuItem<String>(
                  value: category,
                  child: Text(category),
                );
              }).toList(),
              onChanged: (String? newValue) {
                setState(() {
                  _selectedCategory = newValue!;
                });
              },
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildTitleField() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'عنوان المشكلة',
          style: TextStyle(
            fontSize: 16,
            fontFamily: 'Beiruti',
            fontWeight: FontWeight.bold,
            color: Colors.black87,
          ),
        ),
        const SizedBox(height: 10),
        TextFormField(
          controller: _titleController,
          decoration: InputDecoration(
            hintText: 'أدخل عنوان مختصر للمشكلة',
            hintStyle: const TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.bold,
              fontFamily: 'Beiruti',
              color: Colors.grey,
            ),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: Colors.grey[300]!),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: Colors.grey[300]!),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: maincolor),
            ),
            contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 15),
          ),
          validator: (value) {
            if (value == null || value.isEmpty) {
              return 'يرجى إدخال عنوان المشكلة';
            }
            return null;
          },
        ),
      ],
    );
  }

  Widget _buildDescriptionField() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'تفاصيل المشكلة',
          style: TextStyle(
            fontSize: 16,
            fontFamily: 'Beiruti',
            fontWeight: FontWeight.bold,
            color: Colors.black87,
          ),
        ),
        const SizedBox(height: 10),
        TextFormField(
          controller: _descriptionController,
          maxLines: 5,
          decoration: InputDecoration(
            hintText: 'اشرح المشكلة بالتفصيل...',
            hintStyle: const TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.bold,
              fontFamily: 'Beiruti',
              color: Colors.grey,
            ),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: Colors.grey[300]!),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: Colors.grey[300]!),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: maincolor),
            ),
            contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 15),
          ),
          validator: (value) {
            if (value == null || value.isEmpty) {
              return 'يرجى إدخال تفاصيل المشكلة';
            }
            if (value.length < 20) {
              return 'يرجى إدخال تفاصيل أكثر (20 حرف على الأقل)';
            }
            return null;
          },
        ),
      ],
    );
  }

  Widget _buildEmailField() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'بريدك الإلكتروني (اختياري)',
          style: TextStyle(
            fontSize: 16,
            fontFamily: 'Beiruti',
            fontWeight: FontWeight.bold,
            color: Colors.black87,
          ),
        ),
        const SizedBox(height: 10),
        TextFormField(
          controller: _emailController,
          keyboardType: TextInputType.emailAddress,
          decoration: InputDecoration(
            hintText: 'example@email.com',
            hintStyle: const TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.bold,
              fontFamily: 'Beiruti',
              color: Colors.grey,
            ),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: Colors.grey[300]!),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: Colors.grey[300]!),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: maincolor),
            ),
            contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 15),
          ),
        ),
      ],
    );
  }

  Widget _buildSubmitButton() {
    return SizedBox(
      width: double.infinity,
      height: 50,
      child: ElevatedButton(
        onPressed: _isSubmitting ? null : _submitReport,
        style: ElevatedButton.styleFrom(
          backgroundColor: maincolor,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(10),
          ),
          elevation: 0,
        ),
        child: _isSubmitting
            ? const SizedBox(
                height: 20,
                width: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                ),
              )
            : const Text(
                'إرسال البلاغ',
                style: TextStyle(
                  fontSize: 16,
                  fontFamily: 'Beiruti',
                  fontWeight: FontWeight.bold,
                  color: Colors.white,
                ),
              ),
      ),
    );
  }

  Widget _buildContactInfo() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.grey[50],
          borderRadius: BorderRadius.circular(15),
          border: Border.all(color: Colors.grey[200]!),
        ),
        child: const Column(
          children: [
            Icon(
              Icons.email_outlined,
              size: 30,
              color: Colors.grey,
            ),
            SizedBox(height: 10),
            Text(
              'معلومات إضافية',
              style: TextStyle(
                fontSize: 16,
                fontFamily: 'Beiruti',
                fontWeight: FontWeight.bold,
                color: Colors.black87,
              ),
            ),
            SizedBox(height: 10),
            Text(
              '• سيتم فتح تطبيق البريد الإلكتروني الخاص بك\n• يمكنك مراجعة المحتوى قبل الإرسال\n• سنقوم بالرد عليك في أقرب وقت ممكن\n• نعتذر عن أي إزعاج قد تسببه المشكلة',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 12,
                fontFamily: 'Beiruti',
                color: Colors.black54,
                fontWeight: FontWeight.bold,
                height: 1.5,
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _submitReport() async {
    if (_formKey.currentState!.validate()) {
      setState(() {
        _isSubmitting = true;
      });

      try {
        // Prepare email content
        final String subject = 'بلاغ عن مشكلة: ${_titleController.text}';
        final String body = '''
مرحباً،

أود الإبلاغ عن المشكلة التالية:

نوع المشكلة: $_selectedCategory
عنوان المشكلة: ${_titleController.text}

تفاصيل المشكلة:
${_descriptionController.text}

${_emailController.text.isNotEmpty ? 'بريدي الإلكتروني: ${_emailController.text}' : ''}

شكراً لكم،
مستخدم تطبيق Business Titans
        ''';

        // Create email URI
        final Uri emailUri = Uri(
          scheme: 'mailto',
          path: 'support@businesstitans.com', // Replace with your actual support email
          queryParameters: {
            'subject': subject,
            'body': body,
          },
        );

        // Launch email client
        if (await canLaunchUrl(emailUri)) {
          await launchUrl(emailUri);
          
          // Show success message
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: const Text(
                  'تم فتح تطبيق البريد الإلكتروني بنجاح',
                  style: TextStyle(
                    fontFamily: 'Beiruti',
                    fontWeight: FontWeight.bold,
                  ),
                ),
                backgroundColor: maincolor,
                behavior: SnackBarBehavior.floating,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
            );
            
            // Clear form after successful submission
            _titleController.clear();
            _descriptionController.clear();
            _emailController.clear();
            setState(() {
              _selectedCategory = 'مشكلة تقنية';
            });
          }
        } else {
          throw Exception('Could not launch email client');
        }
      } catch (e) {
        // Show error message
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: const Text(
                'حدث خطأ في فتح تطبيق البريد الإلكتروني',
                style: TextStyle(
                  fontFamily: 'Beiruti',
                  fontWeight: FontWeight.bold,
                ),
              ),
              backgroundColor: Colors.red,
              behavior: SnackBarBehavior.floating,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          );
        }
      } finally {
        if (mounted) {
          setState(() {
            _isSubmitting = false;
          });
        }
      }
    }
  }
} 