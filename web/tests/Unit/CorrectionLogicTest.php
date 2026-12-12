<?php

use App\Corrections\ApplyCorrection;
use App\Corrections\InterpretByRules;

function correctionLogicPlan(): array
{
    return [
        'format' => 'pov',
        'fragment' => ['start' => 8.0, 'end' => 16.0],
        'duration' => 8.0,
        'ai_label' => 'Montaj asistat de AI',
        'shots' => [
            ['id' => 'c1', 'footage_id' => 114, 'label' => 'fereastra la apus', 'in' => 1.0, 'start' => 0.0, 'duration' => 3.0, 'chosen_by' => 'ai'],
            ['id' => 'c2', 'footage_id' => 116, 'label' => 'luminițe pe perete', 'in' => 2.0, 'start' => 3.0, 'duration' => 2.5, 'chosen_by' => 'ai'],
            ['id' => 'c3', 'footage_id' => 118, 'label' => 'cana de pe birou', 'in' => 0.5, 'start' => 5.5, 'duration' => 2.5, 'chosen_by' => 'ai'],
        ],
        'texts' => [
            ['id' => 't1', 'role' => 'pov', 'text' => 'POV: am plecat fără să spunem cuiva', 'start' => 0.0, 'end' => 3.0, 'position' => 'sus', 'chosen_by' => 'ai'],
            ['id' => 't2', 'role' => 'vers', 'text' => 'Toată gașca-n mașină', 'start' => 0.0, 'end' => 4.0, 'position' => 'jos', 'chosen_by' => 'ai'],
            ['id' => 't3', 'role' => 'vers', 'text' => 'Ne prinde seara', 'start' => 4.0, 'end' => 8.0, 'position' => 'jos', 'chosen_by' => 'ai'],
        ],
        'lyrics' => [
            ['id' => 'L1', 'start' => 0.0, 'end' => 4.0, 'text' => 'Toată gașca-n mașină'],
            ['id' => 'L2', 'start' => 4.0, 'end' => 8.0, 'text' => 'Ne prinde seara'],
        ],
    ];
}

function correctionLogicFootages(): array
{
    return [
        ['id' => 114, 'label' => 'fereastra la apus', 'origin' => 'upload'],
        ['id' => 116, 'label' => 'luminițe pe perete', 'origin' => 'ai_image'],
        ['id' => 118, 'label' => 'cana de pe birou', 'origin' => 'upload'],
    ];
}

it('replaces a footage without changing shot or clip timing', function () {
    $plan = correctionLogicPlan();
    $beforeTimings = array_map(fn (array $shot) => [$shot['start'], $shot['duration']], $plan['shots']);
    $result = (new ApplyCorrection)->apply($plan, correctionLogicFootages(), [[
        'op' => 'replace_footage', 'shot_id' => 'c1', 'footage_id' => 118,
    ]]);

    expect($result['plan']['shots'][0]['footage_id'])->toBe(118)
        ->and($result['plan']['shots'][0]['label'])->toBe('cana de pe birou')
        ->and($result['plan']['shots'][0]['chosen_by'])->toBe('artist')
        ->and(array_map(fn (array $shot) => [$shot['start'], $shot['duration']], $result['plan']['shots']))->toBe($beforeTimings)
        ->and($result['plan']['fragment'])->toBe($plan['fragment'])
        ->and($result['plan']['duration'])->toBe($plan['duration'])
        ->and($result['changed'][0])->toBe('Cadrul 1: fereastra la apus → cana de pe birou');
});

it('swaps footage data but leaves the shot timings in place', function () {
    $plan = correctionLogicPlan();
    $beforeTimings = array_map(fn (array $shot) => [$shot['start'], $shot['duration']], $plan['shots']);
    $result = (new ApplyCorrection)->apply($plan, correctionLogicFootages(), [[
        'op' => 'swap_shots', 'a' => 'c1', 'b' => 'c2',
    ]]);

    expect($result['plan']['shots'][0]['footage_id'])->toBe(116)
        ->and($result['plan']['shots'][0]['in'])->toBe(2.0)
        ->and($result['plan']['shots'][1]['footage_id'])->toBe(114)
        ->and($result['plan']['shots'][1]['in'])->toBe(1.0)
        ->and(array_map(fn (array $shot) => [$shot['start'], $shot['duration']], $result['plan']['shots']))->toBe($beforeTimings)
        ->and($result['changed'])->toBe(['Cadrele 1 și 2 au fost inversate']);
});

it('trims editable text and rejects lyric wording changes', function () {
    $plan = correctionLogicPlan();
    $result = (new ApplyCorrection)->apply($plan, correctionLogicFootages(), [[
        'op' => 'set_text', 'text_id' => 't1', 'text' => '  POV: ne vedem acasă  ',
    ]]);

    expect($result['plan']['texts'][0]['text'])->toBe('POV: ne vedem acasă')
        ->and($result['plan']['texts'][0]['chosen_by'])->toBe('artist')
        ->and($result['changed'][0])->toContain('Textul POV:')
        ->and($result['plan']['lyrics'])->toBe($plan['lyrics']);

    $rejected = (new ApplyCorrection)->apply($plan, correctionLogicFootages(), [[
        'op' => 'set_text', 'text_id' => 't2', 'text' => 'versuri schimbate',
    ]]);
    expect($rejected['changed'])->toBe([])
        ->and($rejected['rejected'])->toBe(['Versurile piesei nu se rescriu; pot fi doar mutate sau ascunse.']);

    $messagePlan = correctionLogicPlan();
    $messagePlan['texts'] = [[
        'id' => 'm1', 'role' => 'mesaj', 'text' => 'Mesajul inițial', 'start' => 0.0,
        'end' => 8.0, 'position' => 'sus', 'chosen_by' => 'ai',
    ]];
    $message = (new ApplyCorrection)->apply($messagePlan, correctionLogicFootages(), [[
        'op' => 'set_text', 'text_id' => 'm1', 'text' => str_repeat('ș', 91),
    ]]);
    expect($message['rejected'])->toBe(['Textul depășește limita de 90 de caractere.']);

    $pov = (new ApplyCorrection)->apply($plan, correctionLogicFootages(), [[
        'op' => 'set_position', 'text_id' => 't1', 'position' => 'centru',
    ]]);
    expect($pov['plan']['texts'][0]['position'])->toBe('centru')
        ->and($pov['plan']['texts'][0]['chosen_by'])->toBe('artist');
});

it('moves all lyric text together and keeps the lyric copy unchanged', function () {
    $plan = correctionLogicPlan();
    $result = (new ApplyCorrection)->apply($plan, correctionLogicFootages(), [[
        'op' => 'set_position', 'text_id' => 't2', 'position' => 'sus',
    ]]);

    expect(array_column($result['plan']['texts'], 'position'))->toBe(['sus', 'sus', 'sus'])
        ->and(array_column($result['plan']['texts'], 'chosen_by'))->toBe(['ai', 'artist', 'artist'])
        ->and($result['plan']['lyrics'])->toBe($plan['lyrics'])
        ->and($result['changed'])->toBe(['Versurile: jos → sus']);
});

it('removes all lyric overlays without deleting the plan lyrics', function () {
    $plan = correctionLogicPlan();
    $result = (new ApplyCorrection)->apply($plan, correctionLogicFootages(), [[
        'op' => 'remove_text', 'text_id' => 't2',
    ]]);

    expect(array_column($result['plan']['texts'], 'id'))->toBe(['t1'])
        ->and($result['plan']['lyrics'])->toBe($plan['lyrics'])
        ->and($result['changed'])->toBe(['Versurile au fost ascunse']);
});

it('recomputes the AI label from the footage origins in the resulting plan', function () {
    $plan = correctionLogicPlan();
    $plan['ai_label'] = 'Montaj asistat de AI';
    $result = (new ApplyCorrection)->apply($plan, correctionLogicFootages(), [[
        'op' => 'replace_footage', 'shot_id' => 'c1', 'footage_id' => 116,
    ]]);

    expect($result['plan']['ai_label'])->toBe('Conține imagini generate cu AI');
});

it('rejects each invalid or unsupported operation without changing the plan', function () {
    $plan = correctionLogicPlan();
    $invalidOperations = [
        ['op' => 'replace_footage', 'shot_id' => 'missing', 'footage_id' => 118],
        ['op' => 'replace_footage', 'shot_id' => 'c1', 'footage_id' => 999],
        ['op' => 'replace_footage', 'shot_id' => 'c1', 'footage_id' => 114],
        ['op' => 'swap_shots', 'a' => 'c1', 'b' => 'missing'],
        ['op' => 'swap_shots', 'a' => 'c1', 'b' => 'c1'],
        ['op' => 'set_text', 'text_id' => 'missing', 'text' => 'Text nou'],
        ['op' => 'set_text', 'text_id' => 't1', 'text' => str_repeat('ș', 61)],
        ['op' => 'set_position', 'text_id' => 't1', 'position' => 'stânga'],
        ['op' => 'set_position', 'text_id' => 'missing', 'position' => 'sus'],
        ['op' => 'remove_text', 'text_id' => 'missing'],
        ['op' => 'not_allowed'],
    ];

    foreach ($invalidOperations as $operation) {
        $result = (new ApplyCorrection)->apply($plan, correctionLogicFootages(), [$operation]);
        expect($result['changed'])->toBe([])
            ->and($result['rejected'])->not->toBeEmpty()
            ->and($result['plan']['shots'])->toBe($plan['shots']);
    }
});

it('interprets Romanian correction phrasings and label word stems', function () {
    $plan = correctionLogicPlan();
    $footages = correctionLogicFootages();
    $rules = new InterpretByRules;
    $cases = [
        ['INLOCUIESTE ferestrele de la apus cu cănile de pe birouri', 'replace_footage', 'c1', 118],
        ['Înlocuiește fereastra la apus din primul cadru cu cana de pe birou. Păstrează restul.', 'replace_footage', 'c1', 118],
        ['Pune luminițe pe perete în cadrul 2', 'replace_footage', 'c2', 116],
        ['Înlocuiește cadrul 2 cu cana de pe birou', 'replace_footage', 'c2', 118],
        ['Pune cana de pe birou în al doilea cadru', 'replace_footage', 'c2', 118],
        ['Pune fereastra la apus în al treilea cadru', 'replace_footage', 'c3', 114],
        ['Pune luminițe pe perete în ultimul cadru', 'replace_footage', 'c3', 116],
        ['Pune cana de pe birou la început', 'replace_footage', 'c1', 118],
        ['Pune luminițe pe perete la final', 'replace_footage', 'c3', 116],
        ['Pune luminițe pe perete cu cana de pe birou', 'replace_footage', 'c2', 118],
        ['Inversează cadrele 1 și 2', 'swap_shots', 'c1', 'c2'],
        ['Inversează cadrele', 'swap_shots', 'c1', 'c2'],
        ['Mută versurile la mijloc', 'set_position', 't2', 'centru'],
        ['Muta textul jos', 'set_position', 't1', 'jos'],
        ['Schimbă textul POV în «Ne mai vedem»', 'set_text', 't1', 'Ne mai vedem'],
        ['scrie "Seara ne găsește"', 'set_text', 't1', 'Seara ne găsește'],
        ['Textul în „Ne-am întors”', 'set_text', 't1', 'Ne-am întors'],
        ["Textul în 'Ne-am întors acasă'", 'set_text', 't1', 'Ne-am întors acasă'],
        ['Șterge versurile', 'remove_text', 't2', null],
        ['Scoate textul POV', 'remove_text', 't1', null],
        ['Ascunde textul', 'remove_text', 't1', null],
    ];

    foreach ($cases as [$instruction, $op, $firstValue, $secondValue]) {
        $result = $rules->interpret($plan, $footages, $instruction);
        expect($result['unsupported'])->toBeNull()
            ->and($result['ops'])->not->toBeEmpty()
            ->and($result['ops'][0]['op'])->toBe($op);

        if ($op === 'replace_footage') {
            expect($result['ops'][0]['shot_id'])->toBe($firstValue)
                ->and($result['ops'][0]['footage_id'])->toBe($secondValue);
        } elseif ($op === 'swap_shots') {
            expect($result['ops'][0]['a'])->toBe($firstValue)
                ->and($result['ops'][0]['b'])->toBe($secondValue);
        } else {
            expect($result['ops'][0]['text_id'])->toBe($firstValue);
            if ($secondValue !== null) {
                expect($result['ops'][0]['position'] ?? $result['ops'][0]['text'])->toBe($secondValue);
            }
        }
    }

    $multiple = $rules->interpret($plan, $footages, 'Mută versurile sus și inversează cadrele 1 și 2. Păstrează restul.');
    expect($multiple['ops'])->toHaveCount(2)->and($multiple['unsupported'])->toBeNull();
});

it('rejects song, duration, cuts and lyric wording requests with Romanian explanations', function () {
    $rules = new InterpretByRules;
    foreach (['schimbă piesa', 'fă-l mai lung', 'schimbă durata', 'schimbă ritmul montajului', 'schimbă versurile'] as $instruction) {
        $result = $rules->interpret(correctionLogicPlan(), correctionLogicFootages(), $instruction);
        expect($result['ops'])->toBe([])
            ->and($result['unsupported'])->toBeString()
            ->and($result['summary'])->toBeString();
    }

    $unknown = $rules->interpret(correctionLogicPlan(), correctionLogicFootages(), 'Fă să fie mai magic');
    expect($unknown['ops'])->toBe([])
        ->and($unknown['unsupported'])->toContain('Nu am înțeles cererea');
});
