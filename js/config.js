window.Erinaldo = {
  ZAP: '5513999998844',
  SERVICOS: [
    ['grama', 'Corte de grama', 'Corte uniforme, acabamento nas bordas e recolhimento das aparas.', 'Cortador passando: a grama fica baixa e uniforme.'],
    ['mensal', 'Manutenção mensal', 'Visitas combinadas para o jardim não sair do ponto.', 'Jardim completo, cuidado de ponta a ponta.'],
    ['podas', 'Podas', 'Cercas vivas, arbustos e árvores com forma e saúde.', 'Cerca viva e copas aparadas na medida.'],
    ['pragas', 'Controle de pragas', 'Identificação e tratamento do que ataca folhas, raízes e gramado.', 'As pragas somem dos canteiros.'],
    ['piscina', 'Limpeza de piscina', 'Retirada de folhas, escovação, aspiração e cuidado com a água.', 'Folhas saem e a água volta a ficar clara.'],
    ['plantio', 'Plantação', 'Plantio de grama, flores, arbustos e mudas no lugar certo.', 'Novas mudas crescendo no canteiro.'],
    ['paisagismo', 'Paisagismo', 'Planejamento do espaço: plantas, pedras e caminhos que combinam com a casa.', 'Caminho, flores e palmeiras compondo o desenho.']
  ],
  $: i => document.getElementById(i),
  el: (t, p, a = {}) => {
    const e = Object.assign(document.createElement(t), a);
    p.appendChild(e);
    return e;
  },
  calmo: matchMedia('(prefers-reduced-motion:reduce)').matches,
  mostrar: () => {}
};
