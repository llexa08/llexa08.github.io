<?php
/**
 * Endpoint para obtener reportes de luminarias y bacheo desde copaci_db.
 */
require_once '../config/database.php';

try {
    // Consultar luminarias con correo y nombre del ciudadano
    $sql_lum = $conexion->query(
        "SELECT l.*, u.correo AS ciudadanoCorreo, u.nombre AS ciudadanoNombre
         FROM reportes_luminarias l
         LEFT JOIN usuarios u ON l.usuario_id = u.id
         ORDER BY l.fecha_registro DESC"
    );
    $lum = $sql_lum->fetchAll(PDO::FETCH_ASSOC);

    foreach ($lum as &$item) {
        $item['entreCalles']     = $item['entre_calles'];
        $item['fechaFormateada'] = date('d/m/Y', strtotime($item['fecha_registro']));
    }

    // Consultar bacheo con correo y nombre del ciudadano
    $sql_bac = $conexion->query(
        "SELECT b.*, u.correo AS ciudadanoCorreo, u.nombre AS ciudadanoNombre
         FROM reportes_bacheo b
         LEFT JOIN usuarios u ON b.usuario_id = u.id
         ORDER BY b.fecha_registro DESC"
    );
    $bac = $sql_bac->fetchAll(PDO::FETCH_ASSOC);

    foreach ($bac as &$item) {
        $item['fechaFormateada'] = date('d/m/Y', strtotime($item['fecha_registro']));
    }

    responder_json(true, ['luminarias' => $lum, 'bacheo' => $bac]);
} catch (PDOException $error) {
    responder_json(false, ['mensaje' => 'Error al consultar reportes: ' . $error->getMessage()]);
}
?>
