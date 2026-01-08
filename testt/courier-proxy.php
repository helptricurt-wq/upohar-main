
<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

// Debug log helper
function debug_log($msg) {
	file_put_contents(__DIR__.'/.debug_courier_proxy.log', date('Y-m-d H:i:s').' '.print_r($msg, true)."\n", FILE_APPEND);
}

$COURIER_API_KEY = null;
if (file_exists(__DIR__ . '/courier_config.php')) {
	require __DIR__ . '/courier_config.php';
}
if (empty($COURIER_API_KEY)) {
	$COURIER_API_KEY = 'w5cBsCqaBFDQsKNkb16ZhI5INpOhwkzFomHuE0lHTKuIjNuRb7QlO8aHVCMZ';
}

$input = json_decode(file_get_contents('php://input'), true);
debug_log(['incoming'=>$input]);

if (!empty($input['endpoint'])) {
	$endpoint = $input['endpoint'];
	$method = strtoupper($input['method'] ?? 'POST');
	$data = $input['data'] ?? null;
	$headers = $input['headers'] ?? [];
	$allowedHosts = [
		'api.bdcourier.com',
		'portal.packzy.com',
		'api-hermes.pathao.com'
	];
	$urlParts = parse_url($endpoint);
	if (!$urlParts || empty($urlParts['host']) || !in_array($urlParts['host'], $allowedHosts, true)) {
		debug_log(['error'=>'endpoint not allowed','endpoint'=>$endpoint]);
		http_response_code(400);
		echo json_encode(['error' => 'endpoint not allowed']);
		exit;
	}
	$ch = curl_init($endpoint);
	curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
	curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
	curl_setopt($ch, CURLOPT_TIMEOUT, 15);
	$outHeaders = [];
	foreach ($headers as $k => $v) {
		$outHeaders[] = $k . ': ' . $v;
	}
	if ($data !== null) {
		if (is_array($data) || is_object($data)) {
			$body = json_encode($data);
			$hasContentType = false;
			foreach ($outHeaders as $h) if (stripos($h, 'content-type:') === 0) $hasContentType = true;
			if (!$hasContentType) $outHeaders[] = 'Content-Type: application/json';
		} else {
			$body = (string)$data;
		}
		curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
	}
	if (!empty($outHeaders)) curl_setopt($ch, CURLOPT_HTTPHEADER, $outHeaders);
	$response = curl_exec($ch);
	if ($response === false) {
		$err = curl_error($ch);
		debug_log(['error'=>'upstream request failed','detail'=>$err]);
		curl_close($ch);
		http_response_code(502);
		echo json_encode(['error' => 'upstream request failed', 'detail' => $err]);
		exit;
	}
	$httpStatus = curl_getinfo($ch, CURLINFO_HTTP_CODE);
	curl_close($ch);
	$decoded = json_decode($response, true);
	debug_log(['response'=>$response,'status'=>$httpStatus]);
	if (json_last_error() === JSON_ERROR_NONE) {
		http_response_code($httpStatus ?: 200);
		echo json_encode($decoded);
		exit;
	}
	http_response_code($httpStatus ?: 200);
	echo json_encode(['result' => (string)$response]);
	exit;
}

$phone = trim($input['phone'] ?? '');
if ($phone === '') {
	debug_log(['error'=>'phone is required']);
	http_response_code(400);
	echo json_encode(['error' => 'phone is required']);
	exit;
}

$payload = json_encode(['phone' => $phone]);
$ch = curl_init('https://api.bdcourier.com/courier-check');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
	'Content-Type: application/json',
	'Authorization: Bearer ' . $COURIER_API_KEY
]);
curl_setopt($ch, CURLOPT_TIMEOUT, 10);
$response = curl_exec($ch);
if ($response === false) {
	$err = curl_error($ch);
	debug_log(['error'=>'upstream request failed','detail'=>$err]);
	curl_close($ch);
	http_response_code(502);
	echo json_encode(['error' => 'upstream request failed', 'detail' => $err]);
	exit;
}
$httpStatus = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
debug_log(['response'=>$response,'status'=>$httpStatus]);
$decoded = json_decode($response, true);
if (json_last_error() === JSON_ERROR_NONE) {
	http_response_code($httpStatus ?: 200);
	echo json_encode($decoded);
	exit;
}
http_response_code($httpStatus ?: 200);
echo json_encode(['result' => (string)$response]);
