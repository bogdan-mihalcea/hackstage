<?php

namespace App\Http\Controllers;

use App\Access\Viewer;
use App\Corrections\CorrectVariant;
use App\Models\ApiRequest;
use App\Models\Song;
use App\Models\Variant;
use App\Models\Version;
use App\Songs\ExpireStaleWork;
use App\Songs\ReserveApiRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Throwable;

class VariantCorrectionController extends Controller
{
    public function api(Request $request, int $id, ReserveApiRequest $reservation, CorrectVariant $correct, Viewer $viewer, ExpireStaleWork $expiry): JsonResponse
    {
        $variant = Variant::visibleTo($viewer)->find($id);
        if (! $variant) {
            return response()->json(['message' => 'Varianta nu există.'], 404);
        }

        $validator = Validator::make($request->all(), [
            'instruction' => ['required', 'string', 'max:500'],
            'base_version_id' => ['required', 'integer'],
            'request_id' => ['required', 'uuid'],
        ], [
            'instruction.required' => 'Scrie corectura în cuvinte.',
            'instruction.string' => 'Corectura trebuie trimisă ca text.',
            'instruction.max' => 'Corectura poate avea cel mult 500 de caractere.',
            'base_version_id.required' => 'Alege versiunea pe care vrei să o corectezi.',
            'base_version_id.integer' => 'Versiunea de bază nu este validă.',
            'request_id.required' => 'Identificatorul cererii este obligatoriu.',
            'request_id.uuid' => 'Identificatorul cererii trebuie să fie un UUID.',
        ]);
        if ($validator->fails()) {
            return response()->json(['message' => $validator->errors()->first()], 422);
        }

        $baseVersionId = (int) $request->input('base_version_id');
        if (! Version::query()->where('variant_id', $variant->id)->whereKey($baseVersionId)->exists()) {
            return response()->json(['message' => 'Versiunea de bază nu aparține acestei variante.'], 422);
        }

        $requestId = (string) $request->input('request_id');
        if (! Str::isUuid($requestId)) {
            return response()->json(['message' => 'Identificatorul cererii trebuie să fie un UUID.'], 422);
        }

        $body = $request->json()->all();
        $route = 'POST /api/variants/'.$variant->id.'/correct';
        $reserved = $reservation->reserve($requestId, $route, $body);

        if ($reserved['conflict']) {
            return response()->json(['message' => 'Identificatorul cererii a fost folosit cu alte date.'], 409);
        }

        /** @var ApiRequest $apiRequest */
        $apiRequest = $reserved['request'];
        $inProgress = ['status' => 'in_lucru', 'request_id' => $requestId, 'version_id' => null];
        if (! $reserved['created']) {
            if ($apiRequest->status === 'in_lucru' && $apiRequest->updated_at?->lt(ExpireStaleWork::cutoff())) {
                $expiry->run(Song::query()->whereKey($variant->song_id));
                $apiRequest->refresh();
            }

            return response()->json($apiRequest->response ?? $inProgress, isset($apiRequest->response['message']) ? 500 : 200);
        }

        $apiRequest->forceFill(['response' => $inProgress])->save();

        try {
            $result = $correct->run($variant, $baseVersionId, (string) $request->input('instruction'));
            $response = $result['rejected'] === null
                ? ['status' => 'gata', 'request_id' => $requestId, 'version_id' => $result['version_id']]
                : [
                    'status' => 'gata',
                    'request_id' => $requestId,
                    'version_id' => null,
                    'rejected' => $result['rejected'],
                ];
            $apiRequest->forceFill(['status' => 'gata', 'response' => $response])->save();

            return response()->json($response);
        } catch (Throwable $exception) {
            report($exception);
            $response = ['message' => 'Nu am putut aplica corectura. Încearcă din nou.'];
            $apiRequest->forceFill(['status' => 'eroare', 'response' => $response])->save();

            return response()->json($response, 500);
        }
    }

    public function store(Request $request, int $id, CorrectVariant $correct, Viewer $viewer): RedirectResponse
    {
        $variant = Variant::visibleTo($viewer)->find($id) ?? abort(404, 'Varianta nu există.');

        $validator = Validator::make($request->all(), [
            'instruction' => ['required', 'string', 'max:500'],
            'base_version_id' => ['required', 'integer'],
        ], [
            'instruction.required' => 'Scrie corectura în cuvinte.',
            'instruction.string' => 'Corectura trebuie trimisă ca text.',
            'instruction.max' => 'Corectura poate avea cel mult 500 de caractere.',
            'base_version_id.required' => 'Alege versiunea pe care vrei să o corectezi.',
            'base_version_id.integer' => 'Versiunea de bază nu este validă.',
        ]);
        if ($validator->fails()) {
            return back()->withErrors(['correct' => $validator->errors()->first()]);
        }

        $baseVersionId = (int) $request->input('base_version_id');
        if (! Version::query()->where('variant_id', $variant->id)->whereKey($baseVersionId)->exists()) {
            return back()->withErrors(['correct' => 'Versiunea de bază nu aparține acestei variante.']);
        }

        try {
            $result = $correct->run($variant, $baseVersionId, (string) $request->input('instruction'));

            return back()->with('correction_result', $result);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(['correct' => 'Nu am putut aplica corectura. Încearcă din nou.']);
        }
    }
}
