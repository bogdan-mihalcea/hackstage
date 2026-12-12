<?php

use App\Campaigns\Campaign;
use App\Campaigns\CampaignEntry;
use App\Kits\FanClip;
use App\Kits\Kit;
use App\Kits\KitOpen;
use App\Models\Batch;
use App\Models\Fragment;
use App\Models\Song;
use App\Models\Variant;
use App\Models\Version;
use Inertia\Testing\AssertableInertia as Assert;

function stageVisibilityKit(string $token, bool $stage): Kit
{
    $song = Song::query()->create([
        'title' => $stage ? 'Piesa de scenă' : 'Piesa de probă',
        'artist' => 'Artist',
        'audio_path' => 'test-missing/audio.m4a',
        'duration' => 40,
        'lyrics' => [],
        'lyrics_source' => 'lrc',
        'status' => 'gata',
    ]);
    $song->forceFill(['is_stage' => $stage])->save();
    $batch = Batch::query()->create(['song_id' => $song->id, 'number' => 1, 'ai_mode' => 'simulat']);
    $fragment = Fragment::query()->create([
        'batch_id' => $batch->id, 'song_id' => $song->id, 'position' => 1, 'author' => 'simulat', 'kind' => 'vers',
        'start' => 8, 'end' => 16, 'line_ids' => [], 'reason' => 'Test.', 'fan_prompt' => 'Filmează.',
    ]);
    $variant = Variant::query()->create(['song_id' => $song->id, 'fragment_id' => $fragment->id, 'format' => 'pov']);
    $version = Version::query()->create(['variant_id' => $variant->id, 'number' => 1, 'author' => 'ai', 'plan' => []]);

    return Kit::query()->create([
        'token' => $token,
        'version_id' => $version->id,
        'title' => $song->title,
        'artist' => 'Artist',
        'fragment_start' => 8,
        'fragment_end' => 16,
        'duration' => 8,
        'audio_path' => 'kits/'.$token.'/fragment.m4a',
        'lyrics' => [],
        'ai_label' => 'Montaj asistat de AI',
    ]);
}

function stageVisibilityCampaign(Kit $kit): Campaign
{
    return Campaign::query()->create([
        'kit_id' => $kit->id,
        'partner_name' => 'Festival demo',
        'title' => 'Campania '.$kit->title,
        'reward' => 'Premiu',
        'winners_count' => 1,
        'status' => 'activa',
    ]);
}

beforeEach(function () {
    $this->withoutVite();
    config(['seed.team_users' => 'echipa']);

    $this->regularWithCampaign = stageVisibilityKit('regularA01', false);
    $this->regularFree = stageVisibilityKit('regularB02', false);
    $this->stageWithCampaign = stageVisibilityKit('stageKitA1', true);
    $this->stageFree = stageVisibilityKit('stageKitB2', true);
    $this->regularCampaign = stageVisibilityCampaign($this->regularWithCampaign);
    $this->stageCampaign = stageVisibilityCampaign($this->stageWithCampaign);
});

it('hides stage kits and their campaigns from an account outside the team', function () {
    $this->withHeaders(['Authorization' => 'Basic '.base64_encode('juriu:x')]);

    $this->get('/campaigns')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('campaigns', 1)->where('campaigns.0.id', $this->regularCampaign->id)
        ->has('kits', 1)->where('kits.0.token', 'regularB02'));

    $this->get('/campaigns/'.$this->regularCampaign->id)->assertOk();
    $this->get('/campaigns/'.$this->stageCampaign->id)->assertNotFound();
    $this->getJson('/api/campaigns')->assertOk()
        ->assertJsonCount(1, 'campaigns')
        ->assertJsonPath('campaigns.0.id', $this->regularCampaign->id)
        ->assertJsonPath('campaigns.0.entry_open', true)
        ->assertJsonPath('campaigns.0.kit.token', 'regularA01')
        ->assertJsonPath('campaigns.0.kit.poster_url', null);
    $this->get('/kits/regularA01/live')->assertOk();
    $this->get('/kits/stageKitA1/live')->assertNotFound();

    $this->post('/kits/stageKitB2/campaign', [
        'partner_name' => 'X', 'title' => 'Y', 'reward' => 'Z', 'winners_count' => 1,
    ])->assertNotFound();
    $this->post('/campaigns/'.$this->stageCampaign->id.'/close')->assertNotFound();
    $this->post('/campaigns/'.$this->stageCampaign->id.'/winners')->assertNotFound();

    $open = KitOpen::query()->create([
        'kit_id' => $this->stageWithCampaign->id, 'version_id' => $this->stageWithCampaign->version_id,
        'key_hash' => hash('sha256', 'fan'), 'source' => 'aplicatie', 'entry' => 'qr',
    ]);
    $clip = FanClip::query()->create([
        'kit_id' => $this->stageWithCampaign->id, 'version_id' => $this->stageWithCampaign->version_id,
        'kit_open_id' => $open->id, 'request_id' => 'stage-visibility-request', 'body_hash' => str_repeat('a', 64),
        'upload_path' => 'fan-clips/x/upload.mp4', 'source' => 'fisier', 'status' => 'gata',
        'client_duration_ms' => 5000, 'audio_offset_ms' => 0,
    ]);
    $entry = CampaignEntry::query()->create([
        'campaign_id' => $this->stageCampaign->id, 'fan_clip_id' => $clip->id,
        'post_url' => 'https://www.tiktok.com/@a/video/1', 'platform' => 'tiktok', 'code' => 'ABC-DEF', 'status' => 'trimisa',
    ]);
    $this->post('/campaign-entries/'.$entry->id.'/reject')->assertNotFound();

    expect($this->stageCampaign->fresh()->status)->toBe('activa')
        ->and($entry->fresh()->status)->toBe('trimisa')
        ->and(Campaign::query()->where('kit_id', $this->stageFree->id)->exists())->toBeFalse();
});

it('shows stage kits and campaigns to the team', function () {
    $this->withHeaders(['Authorization' => 'Basic '.base64_encode('echipa:x')]);

    $this->get('/campaigns')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('campaigns', 2)
        ->has('kits', 2));
    $this->get('/campaigns/'.$this->stageCampaign->id)->assertOk();
    $this->get('/kits/stageKitA1/live')->assertOk();

    $this->regularCampaign->update(['status' => 'inchisa']);
    $list = $this->getJson('/api/campaigns')->assertOk()->json('campaigns');
    expect(array_column($list, 'id'))->toBe([$this->stageCampaign->id, $this->regularCampaign->id])
        ->and($list[1]['entry_open'])->toBeFalse()
        ->and(array_keys($list[0]))->toBe(['id', 'partner_name', 'title', 'reward', 'hashtag', 'ends_at', 'entry_open', 'kit'])
        ->and(array_keys($list[0]['kit']))->toBe(['token', 'title', 'artist', 'poster_url']);
});

it('still opens a stage kit by its token for a fan', function () {
    $this->withHeaders(['Authorization' => 'Basic '.base64_encode('juriu:x'), 'X-Fan-Key' => 'fan-phone'])
        ->postJson('/api/k/stageKitA1/open', ['entry' => 'qr'])
        ->assertOk()
        ->assertJsonPath('title', 'Piesa de scenă');
    $this->get('/k/stageKitA1')->assertOk();
});
