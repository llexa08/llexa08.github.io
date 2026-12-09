<?php
/**
 * Endpoint para obtener todas las constancias registradas en copaci_db.
 */
require_once '../config/database.php';

try {
    // Consultar constancias uniendo el correo del usuario solicitante
    $sql = $conexion->query(
        "SELECT c.*, u.correo AS ciudadanoCorreo
         FROM constancias c
         LEFT JOIN usuarios u ON c.usuario_id = u.id
         ORDER BY c.fecha_solicitud DESC"
    );
    $lista = $sql->fetchAll(PDO::FETCH_ASSOC);

    // Adaptar campos esperados por la interfaz JavaScript
    foreach ($lista as &$item) {
        $item['fechaFormateada']    = date('d/m/Y', strtotime($item['fecha_solicitud']));
        $item['ciudadanoNombre']    = $item['nombre'];
        $item['tiempoResidencia']   = $item['tiempo_residencia'] ?: 'No especificado';
        $item['observacionesAdmin'] = $item['observaciones'] ?? '';
    }

    responder_json(true, ['datos' => $lista]);
} catch (PDOException $error) {
    responder_json(false, ['mensaje' => 'Error al consultar: ' . $error->getMessage()]);
}
?>
