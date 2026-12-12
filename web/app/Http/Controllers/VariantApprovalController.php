<?php

namespace App\Http\Controllers;

use App\Models\Variant;
use App\Songs\ApprovalRejected;
use App\Songs\ApproveVariant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Throwable;

class VariantApprovalController extends Controller
{
    public function api(Request $request, int $id, ApproveVariant $approve): JsonResponse
    {
        $variant = Variant::query()->find($id);
        if (! $variant) {
            return response()->json(['message' => 'Varianta nu există.'], 404);
        }

        $versionId = filter_var($request->input('version_id'), FILTER_VALIDATE_INT);
        if ($versionId === false || $versionId === null) {
            return response()->json(['message' => 'Alege o versiune pentru aprobare.'], 422);
        }

        try {
            return response()->json($approve->run($variant, $versionId));
        } catch (ApprovalRejected $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json(['message' => 'Nu am putut pregăti kitul. Încearcă din nou.'], 500);
        }
    }

    public function store(Request $request, int $id, ApproveVariant $approve): RedirectResponse
    {
        $variant = Variant::query()->find($id);
        if (! $variant) {
            return back()->withErrors(['approve' => 'Varianta nu există.']);
        }

        $versionId = filter_var($request->input('version_id'), FILTER_VALIDATE_INT);
        if ($versionId === false || $versionId === null) {
            return back()->withErrors(['approve' => 'Alege o versiune pentru aprobare.']);
        }

        try {
            $approve->run($variant, $versionId);

            return back()->with('success', 'Versiunea a fost aprobată.');
        } catch (ApprovalRejected $exception) {
            return back()->withErrors(['approve' => $exception->getMessage()]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(['approve' => 'Nu am putut pregăti kitul. Încearcă din nou.']);
        }
    }
}
