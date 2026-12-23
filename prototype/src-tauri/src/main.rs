// En Windows, evita que el ejecutable abra una consola aparte.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    nitu_prototype_lib::run();
}
