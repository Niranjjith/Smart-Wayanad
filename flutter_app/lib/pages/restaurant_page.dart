import 'package:flutter/material.dart';

import 'local_directory_page.dart';

class RestaurantPage extends StatelessWidget {
  const RestaurantPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const LocalDirectoryPage(
      category: LocalDirectoryCategory.restaurants,
    );
  }
}
