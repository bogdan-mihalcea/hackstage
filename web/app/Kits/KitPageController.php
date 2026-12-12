<?php

namespace App\Kits;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class KitPageController
{
    public function __invoke(Request $request, string $token): Response|HttpResponse
    {
        if (! Kit::query()->where('token', $token)->exists()) {
            return Inertia::render('kit/Missing')->toResponse($request)->setStatusCode(404);
        }

        return Inertia::render('kit/Show', [
            'token' => $token,
            'fromQr' => $request->query('e') === 'qr',
        ]);
    }
}
