import 'package:flutter/material.dart';

import 'local_directory_page.dart';

class ClinicPage extends StatelessWidget {
  const ClinicPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const LocalDirectoryPage(
      category: LocalDirectoryCategory.clinics,
    );
  }
}
