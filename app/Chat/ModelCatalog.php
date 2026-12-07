<?php

namespace App\Chat;

/**
 * The models a user can chat with.
 */
interface ModelCatalog
{
    /**
     * The names of the available models, sorted.
     *
     * @return list<string>
     *
     * @throws ModelServerUnavailable
     */
    public function models(): array;
}
