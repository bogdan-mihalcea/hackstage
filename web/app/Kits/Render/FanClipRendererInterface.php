<?php

namespace App\Kits\Render;

interface FanClipRendererInterface
{
    public function render(FanClipInput $in): FanClipResult;
}
