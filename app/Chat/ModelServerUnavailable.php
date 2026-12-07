<?php

namespace App\Chat;

use RuntimeException;

/**
 * The model server could not be reached or gave an unusable answer.
 */
final class ModelServerUnavailable extends RuntimeException {}
