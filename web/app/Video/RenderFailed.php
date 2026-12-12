<?php

namespace App\Video;

use RuntimeException;

/**
 * A render that could not finish. The message is in Romanian and safe to show on the phone.
 */
class RenderFailed extends RuntimeException {}
