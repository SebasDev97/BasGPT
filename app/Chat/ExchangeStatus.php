<?php

namespace App\Chat;

/**
 * Where a saved exchange's reply ended up.
 */
enum ExchangeStatus: string
{
    /** The reply is being generated (or the server died while generating it). */
    case Streaming = 'streaming';

    /** The model finished the reply. */
    case Done = 'done';

    /** The user stopped the reply; what arrived until then is kept. */
    case Stopped = 'stopped';

    /** The reply failed; see the exchange's error. */
    case Failed = 'failed';
}
