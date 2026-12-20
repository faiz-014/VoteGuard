-- Run as a MySQL administrator. This creates an empty application database.
CREATE DATABASE IF NOT EXISTS voteguard
    CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- In Workbench run the following two commands separately AFTER replacing
-- YOUR_CHOSEN_PASSWORD with a strong password you choose and keep private.
-- CREATE USER 'voteguard_app'@'localhost' IDENTIFIED BY 'YOUR_CHOSEN_PASSWORD';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON voteguard.* TO 'voteguard_app'@'localhost';
-- Database schema changes will be run by an administrator in Module 2.
SHOW DATABASES LIKE 'voteguard';
