import 'package:flutter/material.dart';

import 'local_directory_page.dart';

class HospitalPage extends StatelessWidget {
  const HospitalPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const LocalDirectoryPage(
      category: LocalDirectoryCategory.hospitals,
    );
  }
}
