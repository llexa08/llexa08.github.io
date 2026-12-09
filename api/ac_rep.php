<?php
/**
 * Endpoint para actualizar el estatus de un reporte de luminaria o bacheo.
 */
require_once '../config/database.php';

$datos = leer_json();
$tipo  = $datos['tipo'] ?? '';

if (!$datos || empty($datos['folio']) || empty($datos['estatus']) || !in_array($tipo, ['luminaria', 'bacheo'], true)) {
    responder_json(false, ['mensaje' => 'Datos incompletos para actualizar reporte.']);
}

$tabla = $tipo === 'luminaria' ? 'reportes_luminarias' : 'reportes_bacheo';

try {
    $sql = $conexion->prepare("UPDATE $tabla SET estatus = :estatus WHERE folio = :folio");
    $sql->execute([
        ':estatus' => $datos['estatus'],
        ':folio'   => $datos['folio']
    ]);

    responder_json(true);
} catch (PDOException $error) {
    responder_json(false, ['mensaje' => 'Error al actualizar reporte: ' . $error->getMessage()]);
}
?>
