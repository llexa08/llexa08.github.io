<?php
/**
 * Endpoint para guardar reportes urbanos (luminarias o bacheo) en copaci_db.
 */
require_once '../config/database.php';

$datos = leer_json();
$tipo  = $datos['tipo'] ?? '';

if (!$datos || !in_array($tipo, ['luminaria', 'bacheo'], true)) {
    responder_json(false, ['mensaje' => 'Tipo de reporte no válido.']);
}

try {
    $uid = obtener_uid($conexion, $datos);

    if ($tipo === 'luminaria') {
        if (empty($datos['calle']) || empty($datos['entreCalles']) || empty($datos['descripcion'])) {
            responder_json(false, ['mensaje' => 'Completa todos los campos del reporte de luminaria.']);
        }
        $folio = 'LUM-' . date('Y') . '-' . rand(1000, 9999);
        $sql = $conexion->prepare(
            "INSERT INTO reportes_luminarias (folio, usuario_id, calle, entre_calles, tipo_falla, descripcion, estatus, fecha_reporte)
             VALUES (:folio, :uid, :calle, :entre, :falla, :desc, 'Pendiente', :fecha)"
        );
        $sql->execute([
            ':folio' => $folio,
            ':uid'   => $uid,
            ':calle' => trim($datos['calle']),
            ':entre' => trim($datos['entreCalles']),
            ':falla' => trim($datos['tipoFalla'] ?? 'Falla general'),
            ':desc'  => trim($datos['descripcion']),
            ':fecha' => !empty($datos['fechaReporte']) ? $datos['fechaReporte'] : date('Y-m-d')
        ]);
    } else {
        if (empty($datos['ubicacion']) || empty($datos['gravedad']) || empty($datos['descripcion'])) {
            responder_json(false, ['mensaje' => 'Completa todos los campos del reporte de bacheo.']);
        }
        $folio = 'BAC-' . date('Y') . '-' . rand(1000, 9999);
        $sql = $conexion->prepare(
            "INSERT INTO reportes_bacheo (folio, usuario_id, ubicacion, gravedad, descripcion, estatus)
             VALUES (:folio, :uid, :ubicacion, :gravedad, :desc, 'Pendiente')"
        );
        $sql->execute([
            ':folio'     => $folio,
            ':uid'       => $uid,
            ':ubicacion' => trim($datos['ubicacion']),
            ':gravedad'  => trim($datos['gravedad']),
            ':desc'      => trim($datos['descripcion'])
        ]);
    }

    responder_json(true, ['folio' => $folio, 'uid' => $uid]);
} catch (PDOException $error) {
    responder_json(false, ['mensaje' => 'Error al guardar reporte: ' . $error->getMessage()]);
}
?>
