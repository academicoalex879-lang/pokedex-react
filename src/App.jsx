import { useEffect, useState } from 'react';
import './App.css';

// URL base da PokéAPI para facilitar as chamadas
const API_BASE = 'https://pokeapi.co/api/v2/pokemon';

// ============================================================================
// COMPONENTE DO CARTÃO INDIVIDUAL DE CADA POKÉMON
// ============================================================================
function CardPokemon({ pokemon, onAdicionar, onEditar, onExcluir }) {
  // Estados locais para controlar a edição de apelido e descrição dentro do card
  const [editando, setEditando] = useState(false);
  const [apelido, setApelido] = useState(pokemon.apelido || "");
  const [descricao, setDescricao] = useState(pokemon.descricao || "");

  // Estado booleano (verdadeiro/falso) para alternar entre sprite normal e shiny
  const [mostrarShiny, setMostrarShiny] = useState(false);

  // Tenta pegar a arte oficial em alta qualidade; se não existir, pega a padrão
  const imagemNormal =
    pokemon.sprites.other?.["official-artwork"]?.front_default ||
    pokemon.sprites.front_default;

  // Pega a imagem da versão Shiny (brilhante)
  const imagemShiny = pokemon.sprites.front_shiny;

  // Decide qual imagem mostrar na tela com base no estado 'mostrarShiny'
  const imagem = mostrarShiny && imagemShiny ? imagemShiny : imagemNormal;

  // Inverte o valor de mostrarShiny (se está true vira false, e vice-versa)
  function shiny() {
    setMostrarShiny(!mostrarShiny);
  }

  return (
    <article className="card">
      {/* Renderização condicional: mostra a imagem se ela existir, senão mostra um aviso */}
      {imagem ? (
        <img src={imagem} alt={`Imagem de ${pokemon.name}`} />
      ) : (
        <div className="sem-imagem">Imagem não disponível</div>
      )}

      <h2>{pokemon.name}</h2>
      
      {/* Só exibe apelido e descrição se eles já tiverem sido preenchidos */}
      {pokemon.apelido && <p>Apelido: {pokemon.apelido}</p>}
      {pokemon.descricao && <p>Descrição: {pokemon.descricao}</p>}

      {/* Bloco de edição: só aparece se o card recebeu a função 'onEditar' (na coleção) */}
      {onEditar && (
        <>
          {editando ? (
            <>
              <label>
                Apelido:
                <input
                  value={apelido}
                  onChange={(event) => setApelido(event.target.value)}
                />
              </label>

              <label>
                Descrição:
                <textarea
                  value={descricao}
                  onChange={(event) => setDescricao(event.target.value)}
                />
              </label>

              {/* Salva os novos dados no componente pai (App) e fecha o modo edição */}
              <button
                onClick={() => {
                  onEditar(pokemon.id, apelido, descricao);
                  setEditando(false);
                }}
              >
                Salvar
              </button>

              {/* Restaura os valores originais e cancela a edição */}
              <button
                onClick={() => {
                  setApelido(pokemon.apelido || "");
                  setDescricao(pokemon.descricao || "");
                  setEditando(false);
                }}
              >
                Cancelar
              </button>
            </>
          ) : (
            <button onClick={() => setEditando(true)}>Editar</button>
          )}
        </>
      )}

      {/* Botão de excluir: só aparece se recebeu a função 'onExcluir' (na coleção) */}
      {onExcluir && (
        <button
          onClick={() => {
            const confirmar = window.confirm(
              "Deseja realmente excluir este Pokémon da coleção?"
            );
            if (confirmar) {
              onExcluir(pokemon.id);
            }
          }}
        >
          Excluir
        </button>
      )}

      <p>Número: {pokemon.id}</p>

      {/* Botão de adicionar: só aparece na listagem geral (onde 'onAdicionar' foi passado) */}
      {onAdicionar && (
        <button onClick={() => onAdicionar(pokemon)}>
          Adicionar à coleção
        </button>
      )}

      {/* Mapeia o array de tipos (ex: grass, poison) e junta com vírgula */}
      <p>Tipo: {pokemon.types.map((item) => item.type.name).join(", ")}</p>

      {/* A API retorna altura em decímetros e peso em hectogramas; dividir por 10 converte para m e kg */}
      <p>Altura: {pokemon.height / 10} m</p>
      <p>Peso: {pokemon.weight / 10} kg</p>

      {/* Botão para alternar o visual Shiny */}
      {imagemShiny && (
        <button onClick={shiny}>
          {mostrarShiny ? "Ver normal" : "Ver Shiny"}
        </button>
      )}
    </article>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL DA APLICAÇÃO
// ============================================================================
export default function App() {
  // --- ESTADOS DE DADOS ---
  const [pokemons, setPokemons] = useState([]); // Lista dos 12 Pokémon carregados da página atual
  const [colecao, setColecao] = useState([]);   // Lista dos Pokémon salvos pelo usuário
  const [pokemonBuscado, setPokemonBuscado] = useState(null); // Guarda o resultado único da busca

  // --- ESTADOS DE CONTAGEM E PAGINAÇÃO ---
  const [offset, setOffset] = useState(0);     // Controla a partir de qual número buscar na API (0, 12, 24...)
  const [totalApi, setTotalApi] = useState(0); // Guarda o número total de Pokémon existentes na API (ex: 1351)

  // --- ESTADOS DE CONTROLE DE INTERFACE ---
  const [busca, setBusca] = useState('');             // Texto digitado no campo de busca
  const [carregando, setCarregando] = useState(true); // Mostra mensagem de "Carregando..." na tela
  const [buscando, setBuscando] = useState(false);    // Desativa o botão enquanto uma pesquisa acontece
  const [erro, setErro] = useState('');               // Guarda mensagens de erro para exibir ao usuário

  // Define quantos Pokémon carregar por página
  const LIMITE_POR_PAGINA = 12;

  // ==========================================================================
  // EFEITO PARA BUSCAR A LISTA INICIAL E MUDAR DE PÁGINA
  // ==========================================================================
  useEffect(() => {
    // AbortController cancela requisições antigas se o usuário mudar de página rápido demais
    const controller = new AbortController();
    setCarregando(true);

    async function carregarPokemons() {
      try {
        // 1. Busca a lista básica usando o limite e o deslocamento (offset) atual
        const resposta = await fetch(
          `${API_BASE}?limit=${LIMITE_POR_PAGINA}&offset=${offset}`,
          { signal: controller.signal }
        );
        if (!resposta.ok) throw new Error('Erro na listagem.');
        
        const lista = await resposta.json();
        
        // Salva a contagem total da API (campo 'count' que vem no JSON da PokéAPI)
        setTotalApi(lista.count);

        // 2. Como a primeira chamada só traz nome e URL, fazemos chamadas paralelas para pegar fotos, tipos, etc.
        const detalhes = await Promise.all(
          lista.results.map(async (item) => {
            const respostaDetalhe = await fetch(item.url, {
              signal: controller.signal,
            });
            if (!respostaDetalhe.ok) throw new Error('Erro ao buscar detalhes.');
            return respostaDetalhe.json();
          })
        );
        
        setPokemons(detalhes);
      } catch (error) {
        if (error.name !== 'AbortError') {
          setErro('Não foi possível carregar os Pokémon. Tente novamente.');
        }
      } finally {
        if (!controller.signal.aborted) setCarregando(false);
      }
    }

    carregarPokemons();
    
    // Função de limpeza: aborta a requisição se o componente desmontar ou o offset mudar
    return () => controller.abort();
  }, [offset]); // O [offset] faz esse bloco rodar toda vez que o usuário clicar em Próximo ou Anterior

  // ==========================================================================
  // FUNÇÃO DE BUSCA ESPECÍFICA (POR NOME OU ID)
  // ==========================================================================
  async function pesquisarPokemon(event) {
    event.preventDefault(); // Evita que o formulário recarregue a página
    const termo = busca.trim().toLowerCase();
    
    // Se a busca estiver vazia, limpa o filtro e volta a mostrar a lista padrão
    if (!termo) {
      setPokemonBuscado(null);
      setErro('');
      return;
    }

    setBuscando(true);
    setErro('');
    try {
      const resposta = await fetch(`${API_BASE}/${encodeURIComponent(termo)}`);
      if (resposta.status === 404) throw new Error('Pokémon não encontrado.');
      if (!resposta.ok) throw new Error('Falha ao consultar a API.');
      
      setPokemonBuscado(await resposta.json());
    } catch (error) {
      setPokemonBuscado(null);
      setErro(error.message);
    } finally {
      setBuscando(false);
    }
  }

  // ==========================================================================
  // FUNÇÕES DE MANIPULAÇÃO DA COLEÇÃO (CRUD)
  // ==========================================================================
  function adicionarPokemon(pokemon) {
    setColecao((listaAtual) => {
      // Verifica pelo ID se o Pokémon já foi adicionado antes
      const jaExiste = listaAtual.some((item) => item.id === pokemon.id);
      if (jaExiste) {
        alert("Esse Pokémon já está na sua coleção!");
        return listaAtual;
      }
      // Retorna um novo array mantendo os antigos e adicionando o novo no final
      return [...listaAtual, pokemon];
    });
  }

  function editarPokemon(id, apelido, descricao) {
    setColecao((listaAtual) =>
      // Percorre a coleção; quando acha o ID correspondente, atualiza apelido e descrição
      listaAtual.map((pokemon) =>
        pokemon.id === id ? { ...pokemon, apelido, descricao } : pokemon
      )
    );
  }

  function excluirPokemon(id) {
    setColecao((listaAtual) =>
      // Filtra a lista mantendo apenas os Pokémon que têm o ID diferente do excluído
      listaAtual.filter((pokemon) => pokemon.id !== id)
    );
  }

  // ==========================================================================
  // FUNÇÕES DE CONTAGEM DE PÁGINAS (PAGINAÇÃO)
  // ==========================================================================
  function proximo() {
    // Soma 12 ao offset atual para buscar a próxima leva
    setOffset((atual) => atual + LIMITE_POR_PAGINA);
  }

  function anterior() {
    // Subtrai 12, usando Math.max para garantir que o número nunca fique menor que 0
    setOffset((atual) => Math.max(0, atual - LIMITE_POR_PAGINA));
  }

  function limparBusca() {
    setBusca('');
    setPokemonBuscado(null);
    setErro('');
  }

  // ==========================================================================
  // CÁLCULOS DE CONTAGEM EM TEMPO REAL (DERIVADOS DO ESTADO)
  // ==========================================================================
  // Se houver uma busca ativa, exibe apenas o Pokémon buscado; senão, exibe a lista da página
  const exibidos = pokemonBuscado ? [pokemonBuscado] : pokemons;

  const totalExibidos = exibidos.length;               // Conta quantos cards estão na tela agora
  const totalColecao = colecao.length;                 // Conta quantos Pokémon o usuário salvou
  const paginaAtual = Math.floor(offset / LIMITE_POR_PAGINA) + 1; // Calcula o número da página (1, 2, 3...)

  // ==========================================================================
  // RENDERIZAÇÃO DA INTERFACE (JSX)
  // ==========================================================================
  return (
    <main className="container">
      <header className="cabecalho">
        <h1>Minha Pokédex</h1>
        <p>Dados consultados em tempo real na PokéAPI.</p>
        
        {/* Painel exibindo as contagens dinâmicas */}
        <p>
          <strong>Exibindo:</strong> {totalExibidos} de {totalApi} Pokémon |{' '}
          <strong>Na coleção:</strong> {totalColecao}
        </p>
      </header>

      {/* Formulário de Pesquisa */}
      <form className="busca" onSubmit={pesquisarPokemon}>
        <label htmlFor="pokemon">Busque pelo nome ou número:</label>
        <div className="controles">
          <input
            id="pokemon"
            type="search"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Ex.: pikachu ou 25"
          />
          <button type="submit" disabled={buscando}>
            {buscando ? 'Buscando...' : 'Pesquisar'}
          </button>
          <button type="button" className="secundario" onClick={limparBusca}>
            Limpar
          </button>
        </div>
      </form>

      {/* Mensagens de feedback de erro ou carregamento */}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {carregando && <p className="aviso">Carregando Pokémon...</p>}

      {!carregando && exibidos.length === 0 && !erro && (
        <p className="aviso">Nenhum Pokémon disponível.</p>
      )}

      {/* Conteúdo principal quando termina de carregar */}
      {!carregando && (
        <>
          {/* Grade com os Pokémon da API */}
          <section className="grade" aria-label="Lista de Pokémon">
            {exibidos.map((pokemon) => (
              <CardPokemon
                key={pokemon.id}
                pokemon={pokemon}
                onAdicionar={adicionarPokemon}
              />
            ))}
          </section>

          {/* Controles de paginação (só aparecem se não estiver filtrando por uma busca única) */}
          {!pokemonBuscado && (
            <div className="paginacao" style={{ margin: '20px 0', display: 'flex', gap: '10px', alignItems: 'center' }}>
              <button onClick={anterior} disabled={offset === 0}>
                Anterior
              </button>
              <span>Página {paginaAtual}</span>
              <button onClick={proximo} disabled={offset + LIMITE_POR_PAGINA >= totalApi}>
                Próximo
              </button>
            </div>
          )}

          {/* Seção da Coleção Pessoal com contagem no título */}
          <section>
            <h2>Minha Coleção ({totalColecao})</h2>

            {totalColecao === 0 ? (
              <p className="aviso">Você ainda não adicionou nenhum Pokémon.</p>
            ) : (
              <div className="grade">
                {colecao.map((pokemon) => (
                  <CardPokemon
                    key={pokemon.id}
                    pokemon={pokemon}
                    onEditar={editarPokemon}
                    onExcluir={excluirPokemon}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
