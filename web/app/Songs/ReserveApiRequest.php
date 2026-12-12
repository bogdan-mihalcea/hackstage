<?php

namespace App\Songs;

use App\Models\ApiRequest;
use Illuminate\Database\QueryException;

class ReserveApiRequest
{
    /**
     * @param  array<string, mixed>  $body
     * @return array{request: ApiRequest, created: bool, conflict: bool}
     */
    public function reserve(string $key, string $route, array $body): array
    {
        $bodyHash = hash('sha256', json_encode(
            $this->canonicalize(['route' => $route, 'body' => $body]),
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR,
        ));

        try {
            $request = ApiRequest::query()->create([
                'key' => $key,
                'route' => $route,
                'body_hash' => $bodyHash,
                'status' => 'in_lucru',
            ]);

            return ['request' => $request, 'created' => true, 'conflict' => false];
        } catch (QueryException $exception) {
            $request = ApiRequest::query()->where('key', $key)->first();
            if (! $request) {
                throw $exception;
            }

            return [
                'request' => $request,
                'created' => false,
                'conflict' => $request->route !== $route || ! hash_equals($request->body_hash, $bodyHash),
            ];
        }
    }

    private function canonicalize(array $value): array
    {
        foreach ($value as &$item) {
            if (is_array($item)) {
                $item = $this->canonicalize($item);
            }
        }
        unset($item);

        if (! array_is_list($value)) {
            ksort($value);
        }

        return $value;
    }
}
