<?php

namespace App\Http\Controllers;

use App\Chat\ModelCatalog;
use App\Chat\ModelServerUnavailable;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

class ModelController extends Controller
{
    /**
     * List the models the user can pick from.
     */
    public function __invoke(ModelCatalog $catalog): JsonResponse
    {
        try {
            return response()->json(['models' => $catalog->models()]);
        } catch (ModelServerUnavailable $e) {
            report($e);

            return response()->json(
                ['message' => 'Could not reach the model server.'],
                Response::HTTP_SERVICE_UNAVAILABLE,
            );
        }
    }
}
