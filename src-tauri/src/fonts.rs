#[tauri::command(async)]
pub fn list_monospace_fonts() -> Result<Vec<String>, String> {
    let mut database = fontdb::Database::new();
    database.load_system_fonts();
    if database.is_empty() {
        return Err("No se ha encontrado ninguna letra en el sistema.".into());
    }
    Ok(monospace_families(database.faces().filter_map(|face| {
        let (family, _) = face.families.first()?;
        Some((family.as_str(), face.monospaced))
    })))
}

fn monospace_families<'a>(faces: impl Iterator<Item = (&'a str, bool)>) -> Vec<String> {
    let mut families: Vec<String> = faces
        .filter(|(family, monospaced)| *monospaced && !family.trim().is_empty())
        .map(|(family, _)| family.to_owned())
        .collect();
    families.sort_by_cached_key(|family| (family.to_lowercase(), family.clone()));
    families.dedup();
    families
}

#[cfg(test)]
mod tests {
    use super::monospace_families;

    #[test]
    fn keeps_each_monospace_family_once_in_alphabetical_order() {
        let faces = [
            ("Liberation Mono", true),
            ("Figtree", false),
            ("hack", true),
            ("DejaVu Sans Mono", true),
            ("Liberation Mono", true),
            (" ", true),
        ];

        assert_eq!(
            monospace_families(faces.into_iter()),
            ["DejaVu Sans Mono", "hack", "Liberation Mono"]
        );
    }

    #[test]
    fn gives_nothing_without_monospace_fonts() {
        assert!(monospace_families([("Figtree", false)].into_iter()).is_empty());
    }
}
